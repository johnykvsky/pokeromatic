import type { IceServerConfig, RtcIcePayload, RtcSdpPayload } from '@pokeromatic/shared';
import { socket } from './socket';

interface PeerEntry {
  pc: RTCPeerConnection;
  audioEl: HTMLAudioElement;
  analyser: AnalyserNode | null;
  volume: number;
  localMuted: boolean;
}

export class VoiceManager {
  private localStream: MediaStream | null = null;
  private audioCtx: AudioContext | null = null;
  private localAnalyser: AnalyserNode | null = null;
  private peers = new Map<string, PeerEntry>();
  private pendingCandidates = new Map<string, RtcIcePayload[]>();
  private speakingUntil = new Map<string, number>();
  private vadTimer: number | null = null;

  private myPlayerId: string | null = null;
  private iceServers: IceServerConfig[] = [];
  private isJoined = false;
  private isMuted = true;
  private onSpeakingChange: ((ids: Set<string>) => void) | null = null;

  setSpeakingListener(cb: (ids: Set<string>) => void): void {
    this.onSpeakingChange = cb;
  }

  private ensureAudioContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.audioCtx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.audioCtx = new AudioCtx();
      }
    }
    if (this.audioCtx && this.audioCtx.state === 'suspended') {
      this.audioCtx.resume().catch(() => {});
    }
    return this.audioCtx;
  }

  async join(deviceId?: string): Promise<void> {
    if (!navigator.mediaDevices?.getUserMedia) {
      throw new Error('Voice requires HTTPS (or localhost).');
    }

    const ctx = this.ensureAudioContext();
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: deviceId
        ? { deviceId: { exact: deviceId }, echoCancellation: true, noiseSuppression: true }
        : { echoCancellation: true, noiseSuppression: true },
      video: false,
    });

    this.localStream = stream;
    this.isJoined = true;
    this.setMuted(true); // Join muted by default

    if (ctx) {
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      source.connect(analyser);
      this.localAnalyser = analyser;
    }

    this.startVadLoop();
    socket.emit('voice:join');
  }

  async switchDevice(deviceId: string): Promise<void> {
    if (!this.isJoined || !navigator.mediaDevices?.getUserMedia) return;
    const newStream = await navigator.mediaDevices.getUserMedia({
      audio: { deviceId: { exact: deviceId }, echoCancellation: true, noiseSuppression: true },
      video: false,
    });
    const newTrack = newStream.getAudioTracks()[0];
    if (!newTrack) return;

    newTrack.enabled = !this.isMuted;
    const oldTrack = this.localStream?.getAudioTracks()[0];
    if (oldTrack) oldTrack.stop();
    this.localStream = newStream;

    for (const entry of this.peers.values()) {
      const sender = entry.pc.getSenders().find((s) => s.track?.kind === 'audio');
      if (sender) {
        await sender.replaceTrack(newTrack);
      }
    }

    const ctx = this.ensureAudioContext();
    if (ctx) {
      const source = ctx.createMediaStreamSource(newStream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      source.connect(analyser);
      this.localAnalyser = analyser;
    }
  }

  leave(): void {
    this.isJoined = false;
    this.isMuted = true;
    this.stopVadLoop();

    if (this.localStream) {
      for (const t of this.localStream.getTracks()) t.stop();
      this.localStream = null;
    }
    this.localAnalyser = null;

    for (const peerId of Array.from(this.peers.keys())) {
      this.removePeer(peerId);
    }
    this.pendingCandidates.clear();
    this.speakingUntil.clear();
    this.onSpeakingChange?.(new Set());
    socket.emit('voice:leave');
  }

  setMuted(muted: boolean): void {
    this.isMuted = muted;
    if (this.localStream) {
      for (const t of this.localStream.getAudioTracks()) {
        t.enabled = !muted;
      }
    }
    socket.emit('voice:setMuted', { isMuted: muted });
  }

  syncPeers(myPlayerId: string | null, voicePeerIds: string[], iceServers: IceServerConfig[]): void {
    this.myPlayerId = myPlayerId;
    this.iceServers = iceServers;

    if (!this.isJoined || !myPlayerId) return;

    const targetSet = new Set(voicePeerIds.filter((id) => id !== myPlayerId));

    for (const existingId of Array.from(this.peers.keys())) {
      if (!targetSet.has(existingId)) {
        this.removePeer(existingId);
      }
    }

    for (const peerId of targetSet) {
      if (!this.peers.has(peerId)) {
        const isInitiator = myPlayerId > peerId;
        this.createPeer(peerId, isInitiator);
      }
    }
  }

  private createPeer(peerId: string, isInitiator: boolean): PeerEntry {
    const pc = new RTCPeerConnection({ iceServers: this.iceServers });
    const audioEl = new Audio();
    audioEl.autoplay = true;

    const entry: PeerEntry = {
      pc,
      audioEl,
      analyser: null,
      volume: 1,
      localMuted: false,
    };
    this.peers.set(peerId, entry);

    if (this.localStream) {
      for (const track of this.localStream.getAudioTracks()) {
        pc.addTrack(track, this.localStream);
      }
    }

    pc.onicecandidate = (ev) => {
      if (ev.candidate) {
        socket.emit('rtc:ice', {
          targetPlayerId: peerId,
          candidate: ev.candidate.toJSON() as RtcIcePayload,
        });
      }
    };

    pc.ontrack = (ev) => {
      const remoteStream = ev.streams[0];
      if (!remoteStream) return;
      audioEl.srcObject = remoteStream;
      audioEl.volume = entry.volume;
      audioEl.muted = entry.localMuted;
      audioEl.play().catch(() => {});

      const ctx = this.ensureAudioContext();
      if (ctx) {
        const source = ctx.createMediaStreamSource(remoteStream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 256;
        source.connect(analyser);
        entry.analyser = analyser;
      }
    };

    if (isInitiator) {
      pc.createOffer()
        .then((offer) => pc.setLocalDescription(offer).then(() => offer))
        .then((offer) => {
          socket.emit('rtc:offer', {
            targetPlayerId: peerId,
            sdp: { type: offer.type, sdp: offer.sdp },
          });
        })
        .catch(() => {});
    }

    return entry;
  }

  async handleOffer(fromPlayerId: string, sdp: RtcSdpPayload): Promise<void> {
    if (!this.isJoined) return;
    let entry = this.peers.get(fromPlayerId);
    if (!entry) {
      entry = this.createPeer(fromPlayerId, false);
    }
    await entry.pc.setRemoteDescription(new RTCSessionDescription(sdp));
    await this.flushCandidates(fromPlayerId, entry.pc);
    const answer = await entry.pc.createAnswer();
    await entry.pc.setLocalDescription(answer);
    socket.emit('rtc:answer', {
      targetPlayerId: fromPlayerId,
      sdp: { type: answer.type, sdp: answer.sdp },
    });
  }

  async handleAnswer(fromPlayerId: string, sdp: RtcSdpPayload): Promise<void> {
    const entry = this.peers.get(fromPlayerId);
    if (!entry) return;
    await entry.pc.setRemoteDescription(new RTCSessionDescription(sdp));
    await this.flushCandidates(fromPlayerId, entry.pc);
  }

  async handleIce(fromPlayerId: string, candidate: RtcIcePayload): Promise<void> {
    const entry = this.peers.get(fromPlayerId);
    if (!entry || !entry.pc.remoteDescription) {
      const queue = this.pendingCandidates.get(fromPlayerId) ?? [];
      queue.push(candidate);
      this.pendingCandidates.set(fromPlayerId, queue);
      return;
    }
    await entry.pc.addIceCandidate(new RTCIceCandidate(candidate)).catch(() => {});
  }

  private async flushCandidates(peerId: string, pc: RTCPeerConnection): Promise<void> {
    const queued = this.pendingCandidates.get(peerId);
    if (!queued) return;
    this.pendingCandidates.delete(peerId);
    for (const c of queued) {
      await pc.addIceCandidate(new RTCIceCandidate(c)).catch(() => {});
    }
  }

  private removePeer(peerId: string): void {
    const entry = this.peers.get(peerId);
    if (!entry) return;
    entry.pc.close();
    entry.audioEl.srcObject = null;
    this.peers.delete(peerId);
    this.pendingCandidates.delete(peerId);
    this.speakingUntil.delete(peerId);
  }

  setPeerVolume(peerId: string, volume: number): void {
    const entry = this.peers.get(peerId);
    if (!entry) return;
    entry.volume = Math.max(0, Math.min(1, volume));
    entry.audioEl.volume = entry.volume;
  }

  getPeerVolume(peerId: string): number {
    return this.peers.get(peerId)?.volume ?? 1;
  }

  setPeerLocalMuted(peerId: string, muted: boolean): void {
    const entry = this.peers.get(peerId);
    if (!entry) return;
    entry.localMuted = muted;
    entry.audioEl.muted = muted;
  }

  isPeerLocalMuted(peerId: string): boolean {
    return this.peers.get(peerId)?.localMuted ?? false;
  }

  private computeRms(analyser: AnalyserNode): number {
    const data = new Uint8Array(analyser.fftSize);
    analyser.getByteTimeDomainData(data);
    let sum = 0;
    for (let i = 0; i < data.length; i++) {
      const v = (data[i] - 128) / 128;
      sum += v * v;
    }
    return Math.sqrt(sum / data.length);
  }

  private startVadLoop(): void {
    if (this.vadTimer !== null) return;
    this.vadTimer = window.setInterval(() => {
      const now = Date.now();
      if (this.localAnalyser && this.myPlayerId && !this.isMuted) {
        if (this.computeRms(this.localAnalyser) > 0.025) {
          this.speakingUntil.set(this.myPlayerId, now + 250);
        }
      }
      for (const [peerId, entry] of this.peers.entries()) {
        if (entry.analyser && !entry.localMuted && this.computeRms(entry.analyser) > 0.025) {
          this.speakingUntil.set(peerId, now + 250);
        }
      }

      const active = new Set<string>();
      for (const [id, until] of this.speakingUntil.entries()) {
        if (until > now) {
          active.add(id);
        } else {
          this.speakingUntil.delete(id);
        }
      }
      this.onSpeakingChange?.(active);
    }, 100);
  }

  private stopVadLoop(): void {
    if (this.vadTimer !== null) {
      clearInterval(this.vadTimer);
      this.vadTimer = null;
    }
  }
}

export const voiceManager = new VoiceManager();
