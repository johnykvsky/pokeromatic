import { randomBytes, randomUUID } from 'node:crypto';
import type { Socket } from 'socket.io';
import type { ClientToServerEvents, ServerToClientEvents } from '@pokeromatic/shared';
import type { RoomInstance, RoomManager, RoomParticipant, TypedIO } from './RoomManager.js';
import { getSocketIp, type UsageMonitor } from '../usageMonitor.js';

type TypedSocket = Socket<ClientToServerEvents, ServerToClientEvents>;

interface SocketContext {
  roomId: string | null;
  playerId: string | null;
}

export function registerSocketHandlers(
  io: TypedIO,
  roomManager: RoomManager,
  usageMonitor?: UsageMonitor
): void {
  const countRoomConnected = (room: RoomInstance): number => {
    let count = 0;
    for (const p of room.participants.values()) {
      if (p.socketId !== null) count += 1;
    }
    return count;
  };

  io.on('connection', (socket: TypedSocket) => {
    const ctx: SocketContext = { roomId: null, playerId: null };
    usageMonitor?.recordSocketConnect(socket.id, getSocketIp(socket.handshake));

    const getRoomAndPlayer = (): { room: RoomInstance; participant: RoomParticipant } | null => {
      if (!ctx.roomId || !ctx.playerId) return null;
      const room = roomManager.getRoom(ctx.roomId);
      if (!room) return null;
      const participant = room.participants.get(ctx.playerId);
      if (!participant) return null;
      return { room, participant };
    };

    socket.on('room:create', (payload, cb) => {
      const name = payload.name?.trim().slice(0, 28) || 'Player';
      const avatarId = payload.avatarId || 'fox';
      const room = roomManager.createRoom(payload.settings);
      const playerId = randomUUID();
      const sessionToken = randomBytes(16).toString('hex');

      const participant: RoomParticipant = {
        playerId,
        sessionToken,
        name,
        avatarId,
        socketId: socket.id,
        isHost: true,
        disconnectedAt: null,
      };

      room.participants.set(playerId, participant);
      room.tokenToPlayerId.set(sessionToken, playerId);

      // Host automatically takes seat 0
      room.table.seatPlayer({
        seatIndex: 0,
        playerId,
        sessionToken,
        name,
        avatarId,
        isHost: true,
      });

      // Optionally seat requested bot players (0..9) spaced naturally around the table
      const botCount = Math.max(0, Math.min(9, Math.floor(Number(payload.botCount) || 0)));
      room.table.addBots(botCount);

      ctx.roomId = room.roomId;
      ctx.playerId = playerId;
      socket.join(room.roomId);

      usageMonitor?.recordRoomCreated({
        roomId: room.roomId,
        hostName: name,
        botCount,
        activeRooms: roomManager.getActiveRoomCount(),
        connectedPlayers: roomManager.getConnectedPlayerCount(),
      });

      cb({ ok: true, roomId: room.roomId, playerId, sessionToken });
      roomManager.broadcastRoomState(room);
    });

    socket.on('room:join', (payload, cb) => {
      const room = roomManager.getRoom(payload.roomId);
      if (!room) {
        cb({ ok: false, error: 'Table not found. Check the room code.' });
        return;
      }

      const name = payload.name?.trim().slice(0, 28) || 'Player';
      const avatarId = payload.avatarId || 'fox';

      // Reconnect via sessionToken if valid
      if (payload.sessionToken) {
        const existingId = room.tokenToPlayerId.get(payload.sessionToken);
        const existing = existingId ? room.participants.get(existingId) : undefined;
        if (existing) {
          existing.socketId = socket.id;
          existing.disconnectedAt = null;
          const seat = room.table.findSeatByPlayerId(existing.playerId);
          if (seat) {
            seat.isConnected = true;
          }
          ctx.roomId = room.roomId;
          ctx.playerId = existing.playerId;
          socket.join(room.roomId);
          roomManager.scheduleCleanupIfEmpty(room);
          roomManager.scheduleHostTransferIfNeeded(room);
          usageMonitor?.recordPlayerJoin({
            roomId: room.roomId,
            playerName: existing.name,
            reconnect: true,
            roomPlayersConnected: countRoomConnected(room),
            totalConnectedPlayers: roomManager.getConnectedPlayerCount(),
          });
          cb({ ok: true, playerId: existing.playerId, sessionToken: existing.sessionToken });
          roomManager.broadcastRoomState(room);
          return;
        }
      }

      const playerId = randomUUID();
      const sessionToken = randomBytes(16).toString('hex');
      const hasHost = Array.from(room.participants.values()).some((p) => p.isHost);

      const participant: RoomParticipant = {
        playerId,
        sessionToken,
        name,
        avatarId,
        socketId: socket.id,
        isHost: !hasHost,
        disconnectedAt: null,
      };

      room.participants.set(playerId, participant);
      room.tokenToPlayerId.set(sessionToken, playerId);

      // Optional requested seat or auto-seat if available
      if (typeof payload.seatIndex === 'number') {
        room.table.seatPlayer({
          seatIndex: payload.seatIndex,
          playerId,
          sessionToken,
          name,
          avatarId,
          isHost: participant.isHost,
        });
      }

      ctx.roomId = room.roomId;
      ctx.playerId = playerId;
      socket.join(room.roomId);
      roomManager.scheduleCleanupIfEmpty(room);

      usageMonitor?.recordPlayerJoin({
        roomId: room.roomId,
        playerName: name,
        reconnect: false,
        roomPlayersConnected: countRoomConnected(room),
        totalConnectedPlayers: roomManager.getConnectedPlayerCount(),
      });

      cb({ ok: true, playerId, sessionToken });
      roomManager.broadcastRoomState(room);
    });

    socket.on('room:sit', (payload, cb) => {
      const rp = getRoomAndPlayer();
      if (!rp) {
        cb({ ok: false, error: 'Not in a room.' });
        return;
      }
      const res = rp.room.table.seatPlayer({
        seatIndex: payload.seatIndex,
        playerId: rp.participant.playerId,
        sessionToken: rp.participant.sessionToken,
        name: rp.participant.name,
        avatarId: rp.participant.avatarId,
        isHost: rp.participant.isHost,
      });
      cb(res);
    });

    socket.on('room:sitOut', (payload) => {
      const rp = getRoomAndPlayer();
      if (!rp) return;
      rp.room.table.setSitOut(rp.participant.playerId, payload.sittingOut);
    });

    socket.on('room:rebuy', (cb) => {
      const rp = getRoomAndPlayer();
      if (!rp) {
        cb?.({ ok: false, error: 'Not in a room.' });
        return;
      }
      const res = rp.room.table.rebuy(rp.participant.playerId);
      cb?.(res);
    });

    socket.on('room:leave', () => {
      const rp = getRoomAndPlayer();
      if (!rp) return;
      const { room, participant } = rp;
      const wasHost = participant.isHost;
      room.table.removePlayer(participant.playerId);
      room.participants.delete(participant.playerId);
      room.tokenToPlayerId.delete(participant.sessionToken);
      socket.leave(room.roomId);
      ctx.roomId = null;
      ctx.playerId = null;

      if (wasHost) {
        roomManager.promoteNextHost(room);
      }
      usageMonitor?.recordPlayerLeave({
        roomId: room.roomId,
        playerName: participant.name,
        roomPlayersConnected: countRoomConnected(room),
      });
      roomManager.broadcastRoomState(room);
      roomManager.scheduleCleanupIfEmpty(room);
    });

    socket.on('game:action', (payload, cb) => {
      const rp = getRoomAndPlayer();
      if (!rp) {
        cb?.({ ok: false, error: 'Not in a room.' });
        return;
      }
      const res = rp.room.table.handleAction(rp.participant.playerId, payload);
      cb?.(res);
    });

    socket.on('game:setPreAction', (payload) => {
      const rp = getRoomAndPlayer();
      if (!rp) return;
      rp.room.table.setPreAction(rp.participant.playerId, payload);
    });

    socket.on('game:showCards', () => {
      const rp = getRoomAndPlayer();
      if (!rp) return;
      rp.room.table.showCards(rp.participant.playerId);
    });

    socket.on('host:startGame', () => {
      const rp = getRoomAndPlayer();
      if (!rp) return;
      const res = rp.room.table.startGame(rp.participant.playerId);
      if (!res.ok && res.error) {
        socket.emit('table:error', { message: res.error });
      }
    });

    socket.on('host:restartGame', () => {
      const rp = getRoomAndPlayer();
      if (!rp) return;
      const res = rp.room.table.restartGame(rp.participant.playerId);
      if (!res.ok && res.error) {
        socket.emit('table:error', { message: res.error });
      }
    });

    socket.on('host:togglePause', () => {
      const rp = getRoomAndPlayer();
      if (!rp) return;
      rp.room.table.togglePause(rp.participant.playerId);
    });

    socket.on('host:updateSettings', (payload) => {
      const rp = getRoomAndPlayer();
      if (!rp) return;
      rp.room.table.updateSettings(rp.participant.playerId, payload);
    });

    socket.on('host:rebuyPlayer', (payload) => {
      const rp = getRoomAndPlayer();
      if (!rp) return;
      rp.room.table.hostGrantChips(rp.participant.playerId, payload.playerId, payload.amount);
    });

    socket.on('host:addBot', () => {
      const rp = getRoomAndPlayer();
      if (!rp || !rp.participant.isHost) return;
      const res = rp.room.table.addBot();
      if (!res.ok && res.error) {
        socket.emit('table:error', { message: res.error });
      }
    });

    socket.on('host:kickPlayer', (payload) => {
      const rp = getRoomAndPlayer();
      if (!rp || !rp.participant.isHost) return;
      if (payload.playerId === rp.participant.playerId) return;

      const target = rp.room.participants.get(payload.playerId);
      if (target) {
        if (target.socketId) {
          io.to(target.socketId).emit('table:kicked', { reason: 'Removed by host.' });
        }
        rp.room.table.removePlayer(target.playerId);
        rp.room.participants.delete(target.playerId);
        rp.room.tokenToPlayerId.delete(target.sessionToken);
        roomManager.broadcastRoomState(rp.room);
        return;
      }

      // Allow removing a bot seat too
      const botSeat = rp.room.table.findSeatByPlayerId(payload.playerId);
      if (botSeat?.isBot) {
        rp.room.table.removePlayer(botSeat.playerId);
        roomManager.broadcastRoomState(rp.room);
      }
    });

    socket.on('chat:send', (payload) => {
      const rp = getRoomAndPlayer();
      if (!rp) return;
      const text = payload.text?.trim().slice(0, 300);
      if (!text) return;
      rp.room.table.addChatMessage({
        senderId: rp.participant.playerId,
        senderName: rp.participant.name,
        avatarId: rp.participant.avatarId,
        text,
      });
      roomManager.broadcastRoomState(rp.room);
    });

    // WebRTC Voice Chat
    socket.on('voice:join', () => {
      const rp = getRoomAndPlayer();
      if (!rp) return;
      const seat = rp.room.table.findSeatByPlayerId(rp.participant.playerId);
      if (seat) {
        seat.isVoiceJoined = true;
        seat.isMuted = true;
        roomManager.broadcastRoomState(rp.room);
      }
    });

    socket.on('voice:leave', () => {
      const rp = getRoomAndPlayer();
      if (!rp) return;
      const seat = rp.room.table.findSeatByPlayerId(rp.participant.playerId);
      if (seat) {
        seat.isVoiceJoined = false;
        seat.isMuted = true;
        roomManager.broadcastRoomState(rp.room);
      }
    });

    socket.on('voice:setMuted', (payload) => {
      const rp = getRoomAndPlayer();
      if (!rp) return;
      const seat = rp.room.table.findSeatByPlayerId(rp.participant.playerId);
      if (seat) {
        seat.isMuted = Boolean(payload.isMuted);
        roomManager.broadcastRoomState(rp.room);
      }
    });

    socket.on('rtc:offer', (payload) => {
      const rp = getRoomAndPlayer();
      if (!rp) return;
      const target = rp.room.participants.get(payload.targetPlayerId);
      if (target?.socketId) {
        io.to(target.socketId).emit('rtc:offer', {
          fromPlayerId: rp.participant.playerId,
          sdp: payload.sdp,
        });
      }
    });

    socket.on('rtc:answer', (payload) => {
      const rp = getRoomAndPlayer();
      if (!rp) return;
      const target = rp.room.participants.get(payload.targetPlayerId);
      if (target?.socketId) {
        io.to(target.socketId).emit('rtc:answer', {
          fromPlayerId: rp.participant.playerId,
          sdp: payload.sdp,
        });
      }
    });

    socket.on('rtc:ice', (payload) => {
      const rp = getRoomAndPlayer();
      if (!rp) return;
      const target = rp.room.participants.get(payload.targetPlayerId);
      if (target?.socketId) {
        io.to(target.socketId).emit('rtc:ice', {
          fromPlayerId: rp.participant.playerId,
          candidate: payload.candidate,
        });
      }
    });

    socket.on('disconnect', (reason) => {
      const disconnectedRoomId = ctx.roomId;
      usageMonitor?.recordSocketDisconnect(socket.id, reason, disconnectedRoomId);
      const rp = getRoomAndPlayer();
      if (!rp) return;
      const { room, participant } = rp;
      participant.socketId = null;
      participant.disconnectedAt = Date.now();
      const seat = room.table.findSeatByPlayerId(participant.playerId);
      if (seat) {
        seat.isConnected = false;
        seat.isVoiceJoined = false;
        seat.isMuted = true;
      }
      roomManager.broadcastRoomState(room);
      roomManager.scheduleHostTransferIfNeeded(room);
      roomManager.scheduleCleanupIfEmpty(room);
    });
  });
}
