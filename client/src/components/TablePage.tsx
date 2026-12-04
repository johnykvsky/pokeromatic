import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Check,
  Clock,
  Coffee,
  Copy,
  LogOut,
  Menu,
  MessageSquare,
  Settings,
  Trophy,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { ClientTableState } from '@pokerosan/shared';
import { socket } from '../lib/socket';
import { isSfxEnabled, setSfxEnabled } from '../lib/sounds';
import { useVoiceChat } from '../hooks/useVoiceChat';
import { ActionBar } from './ActionBar';
import { ChatPanel } from './ChatPanel';
import { HostSettingsModal } from './HostSettingsModal';
import { MatchWinnerOverlay } from './MatchWinnerOverlay';
import { PokerTableView } from './PokerTableView';
import { ThemeSwitcher } from './ThemeSwitcher';
import { VersionBadge } from './VersionBadge';
import { VoiceControls } from './VoiceControls';

interface TablePageProps {
  tableState: ClientTableState;
  error: string | null;
  onClearError: () => void;
  onLeave: () => void;
  onOpenBlindLevels: () => void;
}

export function TablePage({
  tableState,
  error,
  onClearError,
  onLeave,
  onOpenBlindLevels,
}: TablePageProps) {
  const [chatOpen, setChatOpen] = useState(
    () => typeof window !== 'undefined' && window.innerWidth >= 1024
  );
  const [seenChatCount, setSeenChatCount] = useState(tableState.chatMessages.length);
  const [hostModalOpen, setHostModalOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [confirmAction, setConfirmAction] = useState<'sitOut' | 'leave' | null>(null);
  const [showWinnerBanner, setShowWinnerBanner] = useState(false);
  const [winnerBannerDurationMs, setWinnerBannerDurationMs] = useState(5000);
  const seenWinnerKeyRef = useRef<string>('');
  const mountedRef = useRef(false);
  const [copied, setCopied] = useState(false);
  const [sfxOn, setSfxOn] = useState(isSfxEnabled());
  const [levelRemainingSec, setLevelRemainingSec] = useState<number | null>(null);

  const matchWinnerKey = tableState.matchWinners
    .map((w) => `${w.playerId}:${w.announcedAt}`)
    .join(',');
  const matchWinnerAnnouncedAt = tableState.matchWinners[0]?.announcedAt ?? 0;
  const matchWinnerReason = tableState.matchWinners[0]?.reason ?? 'winning_count';

  useEffect(() => {
    const isInitialMount = !mountedRef.current;
    mountedRef.current = true;

    if (!matchWinnerKey) {
      seenWinnerKeyRef.current = '';
      setShowWinnerBanner(false);
      return;
    }

    if (seenWinnerKeyRef.current !== matchWinnerKey) {
      seenWinnerKeyRef.current = matchWinnerKey;
      if (
        matchWinnerReason === 'winning_count' &&
        isInitialMount &&
        matchWinnerAnnouncedAt > 0
      ) {
        const elapsed = Date.now() - matchWinnerAnnouncedAt;
        if (elapsed >= 5000) {
          return;
        }
        setWinnerBannerDurationMs(Math.max(1000, 5000 - Math.max(0, elapsed)));
      } else {
        setWinnerBannerDurationMs(5000);
      }
      setShowWinnerBanner(true);
    }
  }, [matchWinnerKey, matchWinnerAnnouncedAt, matchWinnerReason]);

  const dismissWinnerBanner = useCallback(() => {
    setShowWinnerBanner(false);
  }, []);

  useEffect(() => {
    if (chatOpen) {
      setSeenChatCount(tableState.chatMessages.length);
    }
  }, [chatOpen, tableState.chatMessages.length]);

  const unreadChatCount = chatOpen
    ? 0
    : Math.max(0, tableState.chatMessages.length - seenChatCount);

  useEffect(() => {
    if (!tableState.levelDeadlineMs) {
      setLevelRemainingSec(null);
      return;
    }
    const update = () => {
      const rem = Math.max(0, Math.ceil((tableState.levelDeadlineMs! - Date.now()) / 1000));
      setLevelRemainingSec(rem);
    };
    update();
    const id = setInterval(update, 500);
    return () => clearInterval(id);
  }, [tableState.levelDeadlineMs]);

  const totalLevels = tableState.settings.blindLevels.length;
  const currentLvlNum = tableState.currentLevelIndex + 1;
  const nextLevel = tableState.settings.blindLevels[tableState.currentLevelIndex + 1] ?? null;

  const formatMmSs = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const voice = useVoiceChat(tableState);

  const mySeat =
    tableState.mySeatIndex !== null ? tableState.seats[tableState.mySeatIndex] : null;
  const isHost = mySeat?.isHost ?? false;
  const isSittingOut = mySeat?.status === 'SITTING_OUT';

  const copyInvite = () => {
    const url = `${window.location.origin}/table/${tableState.roomId}`;
    navigator.clipboard.writeText(url).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };

  const toggleSfx = () => {
    const next = !sfxOn;
    setSfxOn(next);
    setSfxEnabled(next);
  };

  const handleLeave = () => {
    if (voice.isVoiceJoined) voice.leaveVoice();
    onLeave();
  };

  const handleSitOutClick = () => {
    setMobileMenuOpen(false);
    if (isSittingOut) {
      socket.emit('room:sitOut', { sittingOut: false });
    } else {
      setConfirmAction('sitOut');
    }
  };

  const handleLeaveClick = () => {
    setMobileMenuOpen(false);
    setConfirmAction('leave');
  };

  return (
    <div className="app-canvas flex h-dvh flex-col overflow-hidden text-[var(--text-primary)]">
      {/* Slim Top Header */}
      <header className="relative z-30 flex min-h-[50px] flex-nowrap sm:flex-wrap items-center justify-between gap-1.5 sm:gap-2 border-b border-[var(--border-subtle)] bg-[var(--bg-bar)] px-2.5 py-1.5 sm:px-3.5 backdrop-blur-md">
        <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
          <div className="flex items-center gap-1.5 shrink-0 pr-0.5">
            <span className="flex h-6 w-6 items-center justify-center rounded-[7px] bg-[var(--accent-soft)] text-sm text-[var(--accent)]">
              ♠
            </span>
            <span className="hidden sm:inline text-[14.5px] font-extrabold tracking-tight text-[var(--text-primary)]">
              Pokerosan
            </span>
          </div>

          <button
            type="button"
            onClick={copyInvite}
            title="Copy invite link"
            className={`hidden sm:inline-flex h-8 items-center gap-1.5 rounded-[9px] border px-2.5 text-xs font-mono-code font-semibold tracking-wider transition cursor-pointer shrink-0 ${
              copied
                ? 'border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent-text)]'
                : 'border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] text-[var(--text-secondary)] hover:border-[var(--border-default)] hover:bg-[var(--bg-surface-hover)] hover:text-[var(--text-primary)]'
            }`}
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5" />
                <span>Copied!</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" />
                <span>{tableState.roomId}</span>
              </>
            )}
          </button>

          {/* Compact Blind Clock */}
          <div className="tabular-nums-club inline-flex h-8 items-center gap-1.5 sm:gap-2 rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] px-2 sm:px-2.5 text-xs text-[var(--text-secondary)] shrink-0">
            <strong className="hidden sm:inline font-bold text-[var(--text-primary)]">
              Lv {currentLvlNum}/{totalLevels}
            </strong>
            <span className="hidden sm:inline text-[var(--border-strong)]">·</span>
            <strong className="font-bold text-[var(--text-primary)]">
              {tableState.settings.smallBlind}/{tableState.settings.bigBlind}
            </strong>
            {levelRemainingSec !== null && (
              <span className="inline-flex items-center gap-1 font-mono-code font-bold text-[var(--accent-text)]">
                <Clock className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
                {formatMmSs(levelRemainingSec)}
              </span>
            )}
            {nextLevel ? (
              <span className="hidden md:inline text-xs text-[var(--text-secondary)]">
                Next{' '}
                <strong className="font-bold text-[var(--text-primary)]">
                  {nextLevel.smallBlind}/{nextLevel.bigBlind}
                </strong>
              </span>
            ) : (
              <span className="hidden md:inline text-xs font-semibold text-[var(--text-muted)]">
                Final Lv
              </span>
            )}
            {tableState.handNumber > 0 && (
              <span className="hidden lg:inline text-xs text-[var(--text-muted)]">
                · Hand #{tableState.handNumber}
              </span>
            )}
          </div>

          {(tableState.settings.winningCountTarget > 0 || tableState.matchWinners.length > 0) && (
            <div
              title={
                tableState.matchWinners.length > 0
                  ? tableState.matchWinners[0].reason === 'elimination'
                    ? 'Eliminated all opponents to win the table'
                    : `Winner of first to ${tableState.settings.winningCountTarget} wins`
                  : `First player to ${tableState.settings.winningCountTarget} wins claims the WINNER badge`
              }
              className="hidden md:inline-flex h-8 tabular-nums-club items-center gap-1.5 rounded-[9px] border border-[var(--gold-border)] bg-[var(--gold-soft)] px-2.5 text-xs font-bold text-[var(--gold-text)] shrink-0"
            >
              <Trophy className="h-3.5 w-3.5" />
              {tableState.matchWinners.length > 0 ? (
                <span>Winner: {tableState.matchWinners.map((w) => w.name).join(' & ')}</span>
              ) : (
                <span>First to {tableState.settings.winningCountTarget}</span>
              )}
            </div>
          )}
        </div>

        <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
          <VoiceControls
            isHttpsSupported={voice.isHttpsSupported}
            isVoiceJoined={voice.isVoiceJoined}
            isMuted={voice.isMuted}
            pttEnabled={voice.pttEnabled}
            devices={voice.devices}
            selectedDeviceId={voice.selectedDeviceId}
            voiceError={voice.voiceError}
            onJoinVoice={voice.joinVoice}
            onLeaveVoice={voice.leaveVoice}
            onToggleMute={voice.toggleMute}
            onTogglePtt={voice.togglePtt}
            onSelectDevice={voice.selectDevice}
          />

          <button
            type="button"
            onClick={toggleSfx}
            title={sfxOn ? 'Mute sound effects' : 'Unmute sound effects'}
            className="hidden sm:inline-flex h-8 w-8 items-center justify-center rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] text-[var(--text-secondary)] hover:border-[var(--border-default)] hover:bg-[var(--bg-surface-hover)] hover:text-[var(--text-primary)] transition cursor-pointer"
          >
            {sfxOn ? (
              <Volume2 className="h-4 w-4 text-[var(--text-primary)]" />
            ) : (
              <VolumeX className="h-4 w-4 text-[var(--text-muted)]" />
            )}
          </button>

          <ThemeSwitcher compact className="hidden sm:inline-flex" />

          {mySeat && (
            <button
              type="button"
              onClick={handleSitOutClick}
              title={isSittingOut ? "I'm Back" : 'Sit Out'}
              className={`hidden sm:inline-flex h-8 items-center gap-1.5 rounded-[9px] border px-2.5 text-xs font-semibold transition cursor-pointer ${
                isSittingOut
                  ? 'border-[var(--gold-border)] bg-[var(--gold-soft)] text-[var(--gold-text)]'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] text-[var(--text-secondary)] hover:border-[var(--border-default)] hover:bg-[var(--bg-surface-hover)] hover:text-[var(--text-primary)]'
              }`}
            >
              <Coffee className="h-3.5 w-3.5" />
              <span>{isSittingOut ? "I'm Back" : 'Sit Out'}</span>
            </button>
          )}

          {isHost && (
            <button
              type="button"
              onClick={() => setHostModalOpen(true)}
              title="Host Table Controls"
              className="inline-flex h-8 items-center gap-1.5 rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] px-2 sm:px-2.5 text-xs font-semibold text-[var(--text-secondary)] hover:border-[var(--border-default)] hover:bg-[var(--bg-surface-hover)] hover:text-[var(--text-primary)] transition cursor-pointer"
            >
              <Settings className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Host</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              setMobileMenuOpen(false);
              setChatOpen((v) => !v);
            }}
            title="Toggle Chat"
            className={`relative inline-flex h-8 items-center gap-1.5 rounded-[9px] border px-2 sm:px-2.5 text-xs font-semibold transition cursor-pointer ${
              chatOpen
                ? 'border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent-text)]'
                : 'border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] text-[var(--text-secondary)] hover:border-[var(--border-default)] hover:bg-[var(--bg-surface-hover)] hover:text-[var(--text-primary)]'
            }`}
          >
            <MessageSquare className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Chat</span>
            {unreadChatCount > 0 && (
              <span className="absolute -top-1.5 -right-1.5 sm:static flex h-4 min-w-4 items-center justify-center rounded-full bg-[var(--accent)] px-1 text-[10px] font-bold leading-none text-white">
                {unreadChatCount > 99 ? '99+' : unreadChatCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={handleLeaveClick}
            title="Leave table"
            className="hidden sm:inline-flex h-8 w-8 items-center justify-center rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] text-[var(--text-secondary)] hover:border-[var(--danger-border)] hover:bg-[var(--danger-soft)] hover:text-[var(--danger-text)] transition cursor-pointer"
          >
            <LogOut className="h-4 w-4" />
          </button>

          {/* Mobile Menu */}
          <div className="relative sm:hidden">
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              title="Menu"
              aria-label="Table menu"
              className={`flex h-8 w-8 items-center justify-center rounded-[9px] border transition cursor-pointer ${
                mobileMenuOpen
                  ? 'border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent-text)]'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] text-[var(--text-secondary)]'
              }`}
            >
              <Menu className="h-4 w-4" />
            </button>

            {mobileMenuOpen && (
              <>
                <div className="fixed inset-0 z-40" onClick={() => setMobileMenuOpen(false)} />
                <div className="absolute right-0 top-full z-50 mt-1.5 w-52 overflow-hidden rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-1.5 shadow-[var(--shadow-popover)]">
                  <div className="flex items-center justify-between px-2.5 py-1.5">
                    <span className="text-[11px] font-semibold text-[var(--text-muted)]">Theme</span>
                    <ThemeSwitcher compact />
                  </div>
                  <div className="my-1 border-t border-[var(--border-subtle)]" />

                  <button
                    type="button"
                    onClick={copyInvite}
                    className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)] transition cursor-pointer"
                  >
                    {copied ? (
                      <>
                        <Check className="h-4 w-4 text-[var(--accent)]" />
                        <span className="text-[var(--accent-text)]">Invite Copied!</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-4 w-4 text-[var(--text-secondary)]" />
                        <span>
                          Copy Invite <span className="font-mono-code">({tableState.roomId})</span>
                        </span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      toggleSfx();
                      setMobileMenuOpen(false);
                    }}
                    className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)] transition cursor-pointer"
                  >
                    {sfxOn ? (
                      <Volume2 className="h-4 w-4 text-[var(--text-secondary)]" />
                    ) : (
                      <VolumeX className="h-4 w-4 text-[var(--text-muted)]" />
                    )}
                    <span>{sfxOn ? 'Mute Sounds' : 'Unmute Sounds'}</span>
                  </button>

                  {mySeat && (
                    <button
                      type="button"
                      onClick={handleSitOutClick}
                      className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)] transition cursor-pointer"
                    >
                      <Coffee className="h-4 w-4 text-[var(--text-secondary)]" />
                      <span>{isSittingOut ? "I'm Back" : 'Sit Out'}</span>
                    </button>
                  )}

                  <div className="my-1 border-t border-[var(--border-subtle)]" />

                  <button
                    type="button"
                    onClick={handleLeaveClick}
                    className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs font-semibold text-[var(--danger-text)] hover:bg-[var(--danger-soft)] transition cursor-pointer"
                  >
                    <LogOut className="h-4 w-4" />
                    <span>Leave Table</span>
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Main Area: Table + ActionBar on Left, Docked Chat Panel on Right */}
      <div className="flex flex-1 min-h-0 overflow-hidden">
        <div className="flex flex-1 min-w-0 flex-col">
          {error && (
            <div
              onClick={onClearError}
              className="mx-auto mt-1.5 cursor-pointer rounded-xl border border-[var(--danger-border)] bg-[var(--danger-soft)] px-4 py-1 text-xs font-semibold text-[var(--danger-text)] shadow-[var(--shadow-sm)]"
            >
              {error} (click to dismiss)
            </div>
          )}

          {/* Main Felt Table */}
          <main className="relative flex flex-1 min-h-0 items-center justify-center overflow-hidden px-1 py-0.5 sm:px-2 sm:py-1">
            <PokerTableView
              tableState={tableState}
              speakingPlayerIds={voice.speakingIds}
              getPeerVolume={voice.getPeerVolume}
              isPeerMuted={voice.isPeerMuted}
              onSit={(seatIndex) => socket.emit('room:sit', { seatIndex }, () => {})}
              onStartGame={() => socket.emit('host:startGame')}
              onRestartGame={() => socket.emit('host:restartGame')}
              onSetPeerVolume={voice.setPeerVolume}
              onSetPeerMuted={voice.setPeerMuted}
            />
            <VersionBadge className="absolute bottom-1.5 right-2.5 z-10" />
          </main>

          {/* Bottom Action Console */}
          <footer className="border-t border-[var(--border-subtle)] bg-[var(--bg-bar)] px-2.5 py-2 sm:px-4 backdrop-blur-md">
            <ActionBar
              tableState={tableState}
              onAction={(action) => socket.emit('game:action', action)}
              onSetPreAction={(pa) => socket.emit('game:setPreAction', pa)}
              onRebuy={(amount) =>
                socket.emit('room:rebuy', amount !== undefined ? { amount } : undefined)
              }
              onShowCards={() => socket.emit('game:showCards')}
            />
          </footer>
        </div>

        {chatOpen && (
          <ChatPanel
            chatMessages={tableState.chatMessages}
            logs={tableState.logs}
            myPlayerId={tableState.myPlayerId}
            onClose={() => setChatOpen(false)}
            onSendChat={(text) => socket.emit('chat:send', { text })}
          />
        )}
      </div>

      <HostSettingsModal
        open={hostModalOpen}
        tableState={tableState}
        onClose={() => setHostModalOpen(false)}
        onOpenBlindLevels={onOpenBlindLevels}
        onTogglePause={() => socket.emit('host:togglePause')}
        onRestartGame={() => socket.emit('host:restartGame')}
        onUpdateSettings={(s) => socket.emit('host:updateSettings', s)}
        onGrantChips={(playerId, amount) =>
          socket.emit('host:rebuyPlayer', { playerId, amount })
        }
        onKickPlayer={(playerId) => socket.emit('host:kickPlayer', { playerId })}
        onAddBot={() => socket.emit('host:addBot')}
      />

      {tableState.matchWinners.length > 0 && showWinnerBanner && (
        <MatchWinnerOverlay
          matchWinners={tableState.matchWinners}
          durationMs={winnerBannerDurationMs}
          canRestart={isHost}
          onDismiss={dismissWinnerBanner}
          onRestart={() => socket.emit('host:restartGame')}
        />
      )}

      {confirmAction && (
        <div
          onClick={() => setConfirmAction(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xs rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 text-center shadow-[var(--shadow-popover)]"
          >
            <h3 className="text-base font-bold text-[var(--text-primary)]">
              {confirmAction === 'leave' ? 'Leave Table?' : 'Sit Out?'}
            </h3>
            <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-secondary)]">
              {confirmAction === 'leave'
                ? 'You will leave your seat and return to the lobby.'
                : 'You will fold the current hand (if active) and sit out until you return.'}
            </p>
            <div className="mt-5 flex items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={() => setConfirmAction(null)}
                className="flex-1 rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface-subtle)] py-2 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)] transition cursor-pointer"
              >
                Cancel
              </button>
              {confirmAction === 'leave' ? (
                <button
                  type="button"
                  onClick={() => {
                    setConfirmAction(null);
                    handleLeave();
                  }}
                  className="flex-1 rounded-xl bg-[var(--danger)] py-2 text-xs font-bold text-white hover:bg-[var(--danger-hover)] transition cursor-pointer"
                >
                  Leave
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setConfirmAction(null);
                    socket.emit('room:sitOut', { sittingOut: true });
                  }}
                  className="btn-primary flex-1 rounded-xl py-2 text-xs font-bold transition cursor-pointer"
                >
                  Sit Out
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
