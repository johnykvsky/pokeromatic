import { useCallback, useEffect, useState } from 'react';
import type { ClientTableState, RtcIcePayload, RtcSdpPayload } from '@pokeromatic/shared';
import { socket } from '../lib/socket';
import { voiceManager } from '../lib/voiceManager';

export function useVoiceChat(tableState: ClientTableState | null) {
  const [isVoiceJoined, setIsVoiceJoined] = useState(false);
  const [isMuted, setIsMuted] = useState(true);
  const [pttEnabled, setPttEnabled] = useState(false);
  const [speakingIds, setSpeakingIds] = useState<Set<string>>(new Set());
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState<string>('');
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [, setForceRender] = useState(0);

  const isHttpsSupported =
    typeof navigator !== 'undefined' && Boolean(navigator.mediaDevices?.getUserMedia);

  useEffect(() => {
    voiceManager.setSpeakingListener((ids) => setSpeakingIds(new Set(ids)));

    const onOffer = (p: { fromPlayerId: string; sdp: RtcSdpPayload }) => {
      voiceManager.handleOffer(p.fromPlayerId, p.sdp).catch(() => {});
    };
    const onAnswer = (p: { fromPlayerId: string; sdp: RtcSdpPayload }) => {
      voiceManager.handleAnswer(p.fromPlayerId, p.sdp).catch(() => {});
    };
    const onIce = (p: { fromPlayerId: string; candidate: RtcIcePayload }) => {
      voiceManager.handleIce(p.fromPlayerId, p.candidate).catch(() => {});
    };

    socket.on('rtc:offer', onOffer);
    socket.on('rtc:answer', onAnswer);
    socket.on('rtc:ice', onIce);

    return () => {
      socket.off('rtc:offer', onOffer);
      socket.off('rtc:answer', onAnswer);
      socket.off('rtc:ice', onIce);
    };
  }, []);

  // Sync WebRTC peers whenever tableState seats change
  useEffect(() => {
    if (!tableState) return;
    const voicePeerIds = tableState.seats
      .filter((s) => s !== null && s.isVoiceJoined)
      .map((s) => s!.playerId);
    voiceManager.syncPeers(tableState.myPlayerId, voicePeerIds, tableState.iceServers);
  }, [tableState]);

  // Push-to-talk Spacebar listener
  useEffect(() => {
    if (!isVoiceJoined || !pttEnabled) return;

    const isInputFocused = () => {
      const tag = document.activeElement?.tagName;
      return tag === 'INPUT' || tag === 'TEXTAREA';
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space' && !e.repeat && !isInputFocused()) {
        e.preventDefault();
        setIsMuted(false);
        voiceManager.setMuted(false);
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space' && !isInputFocused()) {
        e.preventDefault();
        setIsMuted(true);
        voiceManager.setMuted(true);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [isVoiceJoined, pttEnabled]);

  const refreshDevices = useCallback(async () => {
    if (!navigator.mediaDevices?.enumerateDevices) return;
    const all = await navigator.mediaDevices.enumerateDevices();
    setDevices(all.filter((d) => d.kind === 'audioinput'));
  }, []);

  const joinVoice = useCallback(async () => {
    setVoiceError(null);
    try {
      await voiceManager.join(selectedDeviceId || undefined);
      setIsVoiceJoined(true);
      setIsMuted(true);
      await refreshDevices();
    } catch (err) {
      setVoiceError(err instanceof Error ? err.message : 'Microphone access denied.');
    }
  }, [refreshDevices, selectedDeviceId]);

  const leaveVoice = useCallback(() => {
    voiceManager.leave();
    setIsVoiceJoined(false);
    setIsMuted(true);
    setPttEnabled(false);
  }, []);

  const toggleMute = useCallback(() => {
    const next = !isMuted;
    setIsMuted(next);
    voiceManager.setMuted(next);
  }, [isMuted]);

  const togglePtt = useCallback(() => {
    const next = !pttEnabled;
    setPttEnabled(next);
    if (next) {
      setIsMuted(true);
      voiceManager.setMuted(true);
    }
  }, [pttEnabled]);

  const selectDevice = useCallback(async (deviceId: string) => {
    setSelectedDeviceId(deviceId);
    await voiceManager.switchDevice(deviceId);
  }, []);

  const setPeerVolume = useCallback((playerId: string, volume: number) => {
    voiceManager.setPeerVolume(playerId, volume);
    setForceRender((n) => n + 1);
  }, []);

  const setPeerMuted = useCallback((playerId: string, muted: boolean) => {
    voiceManager.setPeerLocalMuted(playerId, muted);
    setForceRender((n) => n + 1);
  }, []);

  return {
    isHttpsSupported,
    isVoiceJoined,
    isMuted,
    pttEnabled,
    speakingIds,
    devices,
    selectedDeviceId,
    voiceError,
    joinVoice,
    leaveVoice,
    toggleMute,
    togglePtt,
    selectDevice,
    setPeerVolume,
    setPeerMuted,
    getPeerVolume: (id: string) => voiceManager.getPeerVolume(id),
    isPeerMuted: (id: string) => voiceManager.isPeerLocalMuted(id),
  };
}
