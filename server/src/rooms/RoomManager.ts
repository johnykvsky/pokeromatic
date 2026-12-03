import { randomBytes, randomInt } from 'node:crypto';
import type { Server } from 'socket.io';
import type {
  ClientToServerEvents,
  ServerToClientEvents,
  TableSettings,
} from '@pokeromatic/shared';
import { PokerTable } from '../engine/PokerTable.js';
import { getIceServers } from '../config.js';
import { loadSavedBlindLevels } from './blindLevelsStore.js';
import type { RoomUsageSummary, UsageMonitor } from '../usageMonitor.js';

export type TypedIO = Server<ClientToServerEvents, ServerToClientEvents>;

export interface RoomParticipant {
  playerId: string;
  sessionToken: string;
  name: string;
  avatarId: string;
  socketId: string | null;
  isHost: boolean;
  disconnectedAt: number | null;
}

export interface RoomInstance {
  roomId: string;
  table: PokerTable;
  participants: Map<string, RoomParticipant>; // keyed by playerId
  tokenToPlayerId: Map<string, string>;
  hostTransferTimer: NodeJS.Timeout | null;
  cleanupTimer: NodeJS.Timeout | null;
}

const ROOM_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export class RoomManager {
  private rooms = new Map<string, RoomInstance>();
  private io: TypedIO;
  private usageMonitor?: UsageMonitor;

  constructor(io: TypedIO, usageMonitor?: UsageMonitor) {
    this.io = io;
    this.usageMonitor = usageMonitor;
  }

  generateRoomId(): string {
    for (let attempt = 0; attempt < 20; attempt++) {
      let id = '';
      for (let i = 0; i < 6; i++) {
        id += ROOM_ALPHABET[randomInt(0, ROOM_ALPHABET.length)];
      }
      if (!this.rooms.has(id)) return id;
    }
    return randomBytes(4).toString('hex').toUpperCase();
  }

  createRoom(settings?: Partial<TableSettings>): RoomInstance {
    const roomId = this.generateRoomId();
    const savedLevels = loadSavedBlindLevels();
    const mergedSettings: Partial<TableSettings> = {
      blindLevels: savedLevels,
      smallBlind: savedLevels[0]?.smallBlind,
      bigBlind: savedLevels[0]?.bigBlind,
      ...settings,
    };
    const room: RoomInstance = {
      roomId,
      table: new PokerTable({
        roomId,
        settings: mergedSettings,
        iceServers: getIceServers(),
        callbacks: {
          onStateChange: () => this.broadcastRoomState(room),
          onSfx: (kind) => this.io.to(roomId).emit('sfx:event', { kind }),
          onHandStart: (info) =>
            this.usageMonitor?.recordHandStart({
              roomId,
              ...info,
            }),
        },
      }),
      participants: new Map(),
      tokenToPlayerId: new Map(),
      hostTransferTimer: null,
      cleanupTimer: null,
    };

    this.rooms.set(roomId, room);
    return room;
  }

  getRoom(roomId: string): RoomInstance | undefined {
    return this.rooms.get(roomId.trim().toUpperCase());
  }

  getActiveRoomCount(): number {
    return this.rooms.size;
  }

  getConnectedPlayerCount(): number {
    let count = 0;
    for (const room of this.rooms.values()) {
      for (const participant of room.participants.values()) {
        if (participant.socketId !== null) {
          count += 1;
        }
      }
    }
    return count;
  }

  getRoomSummaries(): RoomUsageSummary[] {
    const summaries: RoomUsageSummary[] = [];
    for (const room of this.rooms.values()) {
      let playersConnected = 0;
      for (const participant of room.participants.values()) {
        if (participant.socketId !== null) {
          playersConnected += 1;
        }
      }
      let bots = 0;
      for (const seat of room.table.seats) {
        if (seat?.isBot) {
          bots += 1;
        }
      }
      summaries.push({
        roomId: room.roomId,
        street: room.table.street,
        handNumber: room.table.handNumber,
        isPaused: room.table.isPaused,
        playersConnected,
        playersTotal: room.participants.size,
        bots,
      });
    }
    return summaries;
  }

  broadcastRoomState(room: RoomInstance): void {
    for (const participant of room.participants.values()) {
      if (participant.socketId) {
        const state = room.table.getStateForPlayer(participant.playerId);
        this.io.to(participant.socketId).emit('table:state', state);
      }
    }
  }

  scheduleCleanupIfEmpty(room: RoomInstance): void {
    const anyConnected = Array.from(room.participants.values()).some(
      (p) => p.socketId !== null
    );
    if (anyConnected) {
      if (room.cleanupTimer) {
        clearTimeout(room.cleanupTimer);
        room.cleanupTimer = null;
      }
      return;
    }

    if (!room.cleanupTimer) {
      room.cleanupTimer = setTimeout(() => {
        room.table.destroy();
        if (room.hostTransferTimer) clearTimeout(room.hostTransferTimer);
        this.rooms.delete(room.roomId);
        this.usageMonitor?.recordRoomCleanedUp(room.roomId, this.rooms.size);
      }, 10 * 60 * 1000);
    }
  }

  scheduleHostTransferIfNeeded(room: RoomInstance): void {
    const currentHost = Array.from(room.participants.values()).find((p) => p.isHost);
    if (currentHost && currentHost.socketId !== null) {
      if (room.hostTransferTimer) {
        clearTimeout(room.hostTransferTimer);
        room.hostTransferTimer = null;
      }
      return;
    }

    if (room.hostTransferTimer) return;
    room.hostTransferTimer = setTimeout(() => {
      room.hostTransferTimer = null;
      this.promoteNextHost(room);
    }, 60 * 1000);
  }

  promoteNextHost(room: RoomInstance): void {
    for (const p of room.participants.values()) {
      p.isHost = false;
      const seat = room.table.findSeatByPlayerId(p.playerId);
      if (seat) seat.isHost = false;
    }

    const candidate =
      Array.from(room.participants.values()).find(
        (p) => p.socketId !== null && room.table.findSeatByPlayerId(p.playerId) !== null
      ) ?? Array.from(room.participants.values()).find((p) => p.socketId !== null);

    if (candidate) {
      candidate.isHost = true;
      const seat = room.table.findSeatByPlayerId(candidate.playerId);
      if (seat) seat.isHost = true;
      room.table.addLog('system', `${candidate.name} is now the host.`);
      this.broadcastRoomState(room);
    }
  }
}
