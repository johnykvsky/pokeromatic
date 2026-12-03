export interface RoomUsageSummary {
  roomId: string;
  street: string;
  handNumber: number;
  isPaused: boolean;
  playersConnected: number;
  playersTotal: number;
  bots: number;
}

export type AuthAuditEvent =
  | { type: 'login_success'; ip: string }
  | { type: 'login_failed'; ip: string }
  | { type: 'login_rate_limited'; ip: string; retryAfterSeconds: number }
  | { type: 'logout'; ip: string }
  | { type: 'socket_rejected'; ip: string };

export interface UsageMonitorOptions {
  now?: () => number;
  log?: (line: string) => void;
}

export interface UsageSnapshot {
  startedAt: string;
  uptimeSeconds: number;
  memoryMb: {
    rss: number;
    heapUsed: number;
    heapTotal: number;
  };
  live: {
    activeSockets: number;
    activeRooms: number;
    connectedPlayers: number;
    seatedBots: number;
    rooms: RoomUsageSummary[];
  };
  totals: {
    auth: {
      loginSuccess: number;
      loginFailed: number;
      loginRateLimited: number;
      logout: number;
      socketRejected: number;
    };
    sockets: {
      totalConnections: number;
      peakConcurrent: number;
    };
    rooms: {
      totalCreated: number;
      totalCleanedUp: number;
      peakActive: number;
    };
    players: {
      totalJoins: number;
      totalReconnects: number;
      totalLeaves: number;
      peakConnected: number;
    };
    games: {
      totalHandsDealt: number;
    };
  };
}

function roundMb(bytes: number): number {
  return Math.round((bytes / (1024 * 1024)) * 10) / 10;
}

export function getSocketIp(handshake: {
  headers?: Record<string, string | string[] | undefined>;
  address?: string;
}): string {
  const forwarded = handshake.headers?.['x-forwarded-for'];
  const firstForwarded = Array.isArray(forwarded)
    ? forwarded[0]
    : typeof forwarded === 'string'
      ? forwarded.split(',')[0]
      : undefined;
  return firstForwarded?.trim() || handshake.address || 'unknown';
}

export class UsageMonitor {
  private readonly startedAtMs: number;
  private readonly now: () => number;
  private readonly writeLog: (line: string) => void;

  private activeSockets = 0;
  private totalSocketConnections = 0;
  private peakSockets = 0;

  private authLoginSuccess = 0;
  private authLoginFailed = 0;
  private authLoginRateLimited = 0;
  private authLogout = 0;
  private authSocketRejected = 0;

  private totalRoomsCreated = 0;
  private totalRoomsCleanedUp = 0;
  private peakRooms = 0;

  private totalPlayerJoins = 0;
  private totalPlayerReconnects = 0;
  private totalPlayerLeaves = 0;
  private peakConnectedPlayers = 0;

  private totalHandsDealt = 0;

  constructor(options: UsageMonitorOptions = {}) {
    this.now = options.now ?? (() => Date.now());
    this.writeLog = options.log ?? ((line) => console.log(line));
    this.startedAtMs = this.now();
  }

  private emit(event: string, details: Record<string, unknown> = {}): void {
    const entry = {
      ts: new Date(this.now()).toISOString(),
      event,
      ...details,
    };
    this.writeLog(JSON.stringify(entry));
  }

  private updatePeakConnectedPlayers(connectedPlayers: number): void {
    if (connectedPlayers > this.peakConnectedPlayers) {
      this.peakConnectedPlayers = connectedPlayers;
    }
  }

  recordAuthEvent(ev: AuthAuditEvent): void {
    switch (ev.type) {
      case 'login_success':
        this.authLoginSuccess += 1;
        this.emit('auth:login_success', { ip: ev.ip });
        break;
      case 'login_failed':
        this.authLoginFailed += 1;
        this.emit('auth:login_failed', { ip: ev.ip });
        break;
      case 'login_rate_limited':
        this.authLoginRateLimited += 1;
        this.emit('auth:login_rate_limited', {
          ip: ev.ip,
          retryAfterSeconds: ev.retryAfterSeconds,
        });
        break;
      case 'logout':
        this.authLogout += 1;
        this.emit('auth:logout', { ip: ev.ip });
        break;
      case 'socket_rejected':
        this.authSocketRejected += 1;
        this.emit('auth:socket_rejected', { ip: ev.ip });
        break;
    }
  }

  recordSocketConnect(socketId: string, ip: string): void {
    this.activeSockets += 1;
    this.totalSocketConnections += 1;
    if (this.activeSockets > this.peakSockets) {
      this.peakSockets = this.activeSockets;
    }
    this.emit('socket:connect', {
      socketId,
      ip,
      activeSockets: this.activeSockets,
    });
  }

  recordSocketDisconnect(socketId: string, reason: string, roomId: string | null): void {
    this.activeSockets = Math.max(0, this.activeSockets - 1);
    this.emit('socket:disconnect', {
      socketId,
      reason,
      ...(roomId ? { roomId } : {}),
      activeSockets: this.activeSockets,
    });
  }

  recordRoomCreated(details: {
    roomId: string;
    hostName: string;
    botCount: number;
    activeRooms: number;
    connectedPlayers: number;
  }): void {
    this.totalRoomsCreated += 1;
    if (details.activeRooms > this.peakRooms) {
      this.peakRooms = details.activeRooms;
    }
    this.updatePeakConnectedPlayers(details.connectedPlayers);
    this.emit('room:create', {
      roomId: details.roomId,
      host: details.hostName,
      bots: details.botCount,
      activeRooms: details.activeRooms,
    });
  }

  recordRoomCleanedUp(roomId: string, activeRooms: number): void {
    this.totalRoomsCleanedUp += 1;
    this.emit('room:cleanup', {
      roomId,
      activeRooms,
    });
  }

  recordPlayerJoin(details: {
    roomId: string;
    playerName: string;
    reconnect: boolean;
    roomPlayersConnected: number;
    totalConnectedPlayers: number;
  }): void {
    if (details.reconnect) {
      this.totalPlayerReconnects += 1;
    } else {
      this.totalPlayerJoins += 1;
    }
    this.updatePeakConnectedPlayers(details.totalConnectedPlayers);
    this.emit(details.reconnect ? 'room:reconnect' : 'room:join', {
      roomId: details.roomId,
      player: details.playerName,
      roomPlayers: details.roomPlayersConnected,
    });
  }

  recordPlayerLeave(details: {
    roomId: string;
    playerName: string;
    roomPlayersConnected: number;
  }): void {
    this.totalPlayerLeaves += 1;
    this.emit('room:leave', {
      roomId: details.roomId,
      player: details.playerName,
      roomPlayers: details.roomPlayersConnected,
    });
  }

  recordHandStart(details: {
    roomId: string;
    handNumber: number;
    eligiblePlayers: number;
    smallBlind: number;
    bigBlind: number;
  }): void {
    this.totalHandsDealt += 1;
    this.emit('game:hand_start', {
      roomId: details.roomId,
      handNumber: details.handNumber,
      players: details.eligiblePlayers,
      blinds: `${details.smallBlind}/${details.bigBlind}`,
      totalHandsDealt: this.totalHandsDealt,
    });
  }

  getSnapshot(rooms: RoomUsageSummary[]): UsageSnapshot {
    const connectedPlayers = rooms.reduce((sum, r) => sum + r.playersConnected, 0);
    const seatedBots = rooms.reduce((sum, r) => sum + r.bots, 0);
    this.updatePeakConnectedPlayers(connectedPlayers);
    if (rooms.length > this.peakRooms) {
      this.peakRooms = rooms.length;
    }

    const mem = process.memoryUsage();
    return {
      startedAt: new Date(this.startedAtMs).toISOString(),
      uptimeSeconds: Math.max(0, Math.floor((this.now() - this.startedAtMs) / 1000)),
      memoryMb: {
        rss: roundMb(mem.rss),
        heapUsed: roundMb(mem.heapUsed),
        heapTotal: roundMb(mem.heapTotal),
      },
      live: {
        activeSockets: this.activeSockets,
        activeRooms: rooms.length,
        connectedPlayers,
        seatedBots,
        rooms,
      },
      totals: {
        auth: {
          loginSuccess: this.authLoginSuccess,
          loginFailed: this.authLoginFailed,
          loginRateLimited: this.authLoginRateLimited,
          logout: this.authLogout,
          socketRejected: this.authSocketRejected,
        },
        sockets: {
          totalConnections: this.totalSocketConnections,
          peakConcurrent: this.peakSockets,
        },
        rooms: {
          totalCreated: this.totalRoomsCreated,
          totalCleanedUp: this.totalRoomsCleanedUp,
          peakActive: this.peakRooms,
        },
        players: {
          totalJoins: this.totalPlayerJoins,
          totalReconnects: this.totalPlayerReconnects,
          totalLeaves: this.totalPlayerLeaves,
          peakConnected: this.peakConnectedPlayers,
        },
        games: {
          totalHandsDealt: this.totalHandsDealt,
        },
      },
    };
  }
}
