import type {
  ClientTableState,
  PreAction,
  RtcIcePayload,
  RtcSdpPayload,
  TableSettings,
} from './types.js';

export type PlayerActionPayload =
  | { type: 'FOLD' }
  | { type: 'CHECK' }
  | { type: 'CALL' }
  | { type: 'BET_OR_RAISE'; amount: number }; // amount = TOTAL street bet (same unit as minBetTo/maxBetTo)

export interface ClientToServerEvents {
  'room:create': (
    payload: {
      name: string;
      avatarId: string;
      settings?: Partial<TableSettings>;
      botCount?: number;
    },
    cb: (
      res:
        | { ok: true; roomId: string; playerId: string; sessionToken: string }
        | { ok: false; error: string }
    ) => void
  ) => void;

  'room:join': (
    payload: {
      roomId: string;
      name: string;
      avatarId: string;
      seatIndex?: number;
      sessionToken?: string;
    },
    cb: (
      res:
        | { ok: true; playerId: string; sessionToken: string }
        | { ok: false; error: string }
    ) => void
  ) => void;

  'room:sit': (
    payload: { seatIndex: number },
    cb: (res: { ok: boolean; error?: string }) => void
  ) => void;
  'room:sitOut': (payload: { sittingOut: boolean }) => void;
  'room:rebuy': (
    payload?: { amount?: number },
    cb?: (res: { ok: boolean; error?: string }) => void
  ) => void;
  'room:leave': () => void;

  'game:action': (
    payload: PlayerActionPayload,
    cb?: (res: { ok: boolean; error?: string }) => void
  ) => void;
  'game:setPreAction': (payload: PreAction | null) => void;
  'game:showCards': () => void;

  // Host-only controls
  'host:startGame': () => void;
  'host:restartGame': () => void;
  'host:togglePause': () => void;
  'host:updateSettings': (payload: Partial<TableSettings>) => void;
  'host:rebuyPlayer': (payload: { playerId: string; amount: number }) => void;
  'host:kickPlayer': (payload: { playerId: string }) => void;
  'host:addBot': () => void;

  // Chat
  'chat:send': (payload: { text: string }) => void;

  // WebRTC Voice Signaling
  'voice:join': () => void;
  'voice:leave': () => void;
  'voice:setMuted': (payload: { isMuted: boolean }) => void;
  'rtc:offer': (payload: { targetPlayerId: string; sdp: RtcSdpPayload }) => void;
  'rtc:answer': (payload: { targetPlayerId: string; sdp: RtcSdpPayload }) => void;
  'rtc:ice': (payload: { targetPlayerId: string; candidate: RtcIcePayload }) => void;
}

export interface ServerToClientEvents {
  'table:state': (state: ClientTableState) => void;
  'table:error': (payload: { message: string }) => void;
  'table:kicked': (payload: { reason: string }) => void;
  'sfx:event': (payload: { kind: 'deal' | 'chip' | 'check' | 'fold' | 'win' | 'turn' }) => void;

  // WebRTC Voice Signaling Relay
  'rtc:offer': (payload: { fromPlayerId: string; sdp: RtcSdpPayload }) => void;
  'rtc:answer': (payload: { fromPlayerId: string; sdp: RtcSdpPayload }) => void;
  'rtc:ice': (payload: { fromPlayerId: string; candidate: RtcIcePayload }) => void;
}
