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
import type { ClientTableState } from '@pokeromatic/shared';
import { socket } from '../lib/socket';
import { isSfxEnabled, setSfxEnabled } from '../lib/sounds';
import { useVoiceChat } from '../hooks/useVoiceChat';
import { ActionBar } from './ActionBar';
import { ChatPanel } from './ChatPanel';
import { HostSettingsModal } from './HostSettingsModal';
import { MatchWinnerOverlay } from './MatchWinnerOverlay';
import { PokerTableView } from './PokerTableView';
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

  const matchWinnerKey = tableState.matchWinners.map((w) => w.playerId).join(',');
  const matchWinnerAnnouncedAt = tableState.matchWinners[0]?.announcedAt ?? 0;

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
      if (isInitialMount && matchWinnerAnnouncedAt > 0) {
        const elapsed = Date.now() - matchWinnerAnnouncedAt;
        if (elapsed >= 5000) {
          // Rejoined well after the 5-second announcement already finished
          return;
        }
        setWinnerBannerDurationMs(Math.max(1000, 5000 - Math.max(0, elapsed)));
      } else {
        setWinnerBannerDurationMs(5000);
      }
      setShowWinnerBanner(true);
    }
  }, [matchWinnerKey, matchWinnerAnnouncedAt]);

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
    <div className="lounge-bg flex h-dvh flex-col overflow-hidden text-[#f4ecdc]">
      {/* Top Mahogany Club Bar */}
      <header className="relative z-30 flex flex-nowrap sm:flex-wrap items-center justify-between gap-1.5 sm:gap-2 border-b border-[#d4af63]/20 bg-[#120c09]/90 px-2.5 py-1.5 sm:px-4 sm:py-2.5 backdrop-blur-md shadow-lg">
        <div className="flex items-center gap-1.5 sm:gap-3 min-w-0">
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <span className="text-base sm:text-lg text-[#d4af63]">♠</span>
            <span className="hidden sm:inline font-serif-club text-lg font-bold tracking-[0.14em] text-[#f0d590]">
              POKEROMATIC
            </span>
          </div>

          <button
            type="button"
            onClick={copyInvite}
            title="Copy invite link"
            className="hidden sm:flex items-center gap-1.5 rounded-lg border border-[#d4af63]/25 bg-[#1b140e] px-2.5 py-1 text-xs font-mono tracking-wider text-[#e8dcc4] hover:border-[#d4af63]/60 hover:bg-[#241a12] transition cursor-pointer shrink-0"
          >
            {copied ? (
              <>
                <Check className="h-3 w-3 sm:h-3.5 sm:w-3.5 text-[#7cc49b]" />
                <span className="text-[#9ae6b4]">Copied!</span>
              </>
            ) : (
              <>
                <Copy className="h-3 w-3 sm:h-3.5 sm:w-3.5 text-[#b59c72]" />
                <span>{tableState.roomId}</span>
              </>
            )}
          </button>

          {/* Engraved Brass Tournament Blind Clock */}
          <div className="tabular-nums-club flex items-center gap-1.5 sm:gap-2.5 rounded-lg border border-[#d4af63]/35 bg-[#18110c]/95 px-2 sm:px-3.5 py-1 text-xs sm:text-sm shadow-inner shrink-0">
            <span className="hidden sm:inline font-extrabold tracking-wide uppercase text-[#f0d590]">
              Lv {currentLvlNum}/{totalLevels}
            </span>
            <span className="hidden sm:inline text-[#6e5a44]">|</span>
            <span className="font-extrabold text-[#fff7e6]">
              {tableState.settings.smallBlind}/{tableState.settings.bigBlind}
            </span>
            {levelRemainingSec !== null && (
              <span className="flex items-center gap-0.5 sm:gap-1 font-mono font-bold text-[#a7f3d0]">
                <Clock className="h-3 w-3 sm:h-3.5 sm:w-3.5 text-[#e8c97e]" />
                {formatMmSs(levelRemainingSec)}
              </span>
            )}
            {nextLevel ? (
              <span className="hidden md:inline text-xs text-[#cbb99d]">
                Next:{' '}
                <strong className="text-sm font-bold text-[#fff7e6]">
                  {nextLevel.smallBlind}/{nextLevel.bigBlind}
                </strong>
              </span>
            ) : (
              <span className="hidden md:inline text-xs font-semibold text-[#9a8b78]">Final Lv</span>
            )}
            {tableState.handNumber > 0 && (
              <span className="hidden lg:inline text-xs font-medium text-[#9a8b78]">
                • Hand #{tableState.handNumber}
              </span>
            )}
          </div>

          {tableState.settings.winningCountTarget > 0 && (
            <div
              title={
                tableState.matchWinners.length > 0
                  ? `Winner of first to ${tableState.settings.winningCountTarget} wins`
                  : `First player to ${tableState.settings.winningCountTarget} wins claims the WINNER badge`
              }
              className="hidden md:flex tabular-nums-club items-center gap-1.5 rounded-lg border border-[#e8c97e]/45 bg-[#241a0e]/95 px-2.5 py-1 text-xs font-extrabold text-[#f7df9c] shadow-inner shrink-0"
            >
              <Trophy className="h-3.5 w-3.5 text-[#e8c97e]" />
              {tableState.matchWinners.length > 0 ? (
                <span>
                  Winner: {tableState.matchWinners.map((w) => w.name).join(' & ')}
                </span>
              ) : (
                <span>First to {tableState.settings.winningCountTarget}</span>
              )}
            </div>
          )}
        </div>

        <div className="flex items-center gap-1 sm:gap-2 shrink-0">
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
            className="hidden sm:inline-flex rounded-lg border border-[#d4af63]/20 bg-[#1b140e] p-1.5 text-[#d6c7ae] hover:border-[#d4af63]/50 hover:bg-[#241a12] cursor-pointer"
          >
            {sfxOn ? <Volume2 className="h-4 w-4 text-[#e8c97e]" /> : <VolumeX className="h-4 w-4 text-[#706253]" />}
          </button>

          {mySeat && (
            <button
              type="button"
              onClick={handleSitOutClick}
              title={isSittingOut ? "I'm Back" : 'Sit Out'}
              className={`hidden sm:flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
                isSittingOut
                  ? 'border-[#e8c97e] bg-[#332412] text-[#f5dc99]'
                  : 'border-[#d4af63]/20 bg-[#1b140e] text-[#d6c7ae] hover:border-[#d4af63]/50 hover:bg-[#241a12]'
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
              className="flex items-center gap-1.5 rounded-lg border border-[#d4af63]/25 bg-[#1b140e] px-2 sm:px-2.5 py-1.5 text-xs font-semibold text-[#e8c97e] hover:border-[#d4af63]/60 hover:bg-[#241a12] cursor-pointer"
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
            className={`relative flex items-center gap-1.5 rounded-lg border px-2 sm:px-2.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
              chatOpen
                ? 'border-[#e8c97e]/60 bg-[#2a1f12] text-[#f3d999]'
                : 'border-[#d4af63]/20 bg-[#1b140e] text-[#d6c7ae] hover:border-[#d4af63]/50 hover:bg-[#241a12]'
            }`}
          >
            <MessageSquare className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Chat</span>
            {unreadChatCount > 0 && (
              <span className="absolute -top-1.5 -right-1.5 sm:static flex h-4 min-w-4 items-center justify-center rounded-full bg-[#d4af63] px-1 text-[10px] font-extrabold leading-none text-[#181009] shadow">
                {unreadChatCount > 99 ? '99+' : unreadChatCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={handleLeaveClick}
            title="Leave table"
            className="hidden sm:inline-flex rounded-lg border border-[#d4af63]/20 bg-[#1b140e] p-1.5 text-[#a89882] hover:border-[#8f2433]/60 hover:bg-[#3a1219] hover:text-[#f5b4bc] cursor-pointer"
          >
            <LogOut className="h-4 w-4" />
          </button>

          {/* Mobile Menu Button (folds Sound, Sit Out, Leave cleanly into a dropdown) */}
          <div className="relative sm:hidden">
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              title="Menu"
              aria-label="Table menu"
              className={`flex items-center justify-center rounded-lg border p-1.5 transition cursor-pointer ${
                mobileMenuOpen
                  ? 'border-[#e8c97e]/60 bg-[#2a1f12] text-[#f3d999]'
                  : 'border-[#d4af63]/20 bg-[#1b140e] text-[#d6c7ae]'
              }`}
            >
              <Menu className="h-4 w-4" />
            </button>

            {mobileMenuOpen && (
              <>
                <div
                  className="fixed inset-0 z-40"
                  onClick={() => setMobileMenuOpen(false)}
                />
                <div className="absolute right-0 top-full z-50 mt-1.5 w-48 overflow-hidden rounded-xl border border-[#d4af63]/35 bg-[#18110c]/98 p-1.5 shadow-2xl backdrop-blur-md">
                  <button
                    type="button"
                    onClick={copyInvite}
                    className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs font-semibold text-[#e8dcc4] hover:bg-[#2a1f12] transition cursor-pointer"
                  >
                    {copied ? (
                      <>
                        <Check className="h-4 w-4 text-[#7cc49b]" />
                        <span className="text-[#9ae6b4]">Invite Copied!</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-4 w-4 text-[#e8c97e]" />
                        <span>
                          Copy Invite <span className="font-mono text-[#f3d999]">({tableState.roomId})</span>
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
                    className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs font-semibold text-[#e8dcc4] hover:bg-[#2a1f12] transition cursor-pointer"
                  >
                    {sfxOn ? (
                      <Volume2 className="h-4 w-4 text-[#e8c97e]" />
                    ) : (
                      <VolumeX className="h-4 w-4 text-[#706253]" />
                    )}
                    <span>{sfxOn ? 'Mute Sounds' : 'Unmute Sounds'}</span>
                  </button>

                  {mySeat && (
                    <button
                      type="button"
                      onClick={handleSitOutClick}
                      className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs font-semibold transition cursor-pointer ${
                        isSittingOut
                          ? 'text-[#f5dc99] hover:bg-[#2a1f12]'
                          : 'text-[#e8dcc4] hover:bg-[#2a1f12]'
                      }`}
                    >
                      <Coffee className="h-4 w-4 text-[#e8c97e]" />
                      <span>{isSittingOut ? "I'm Back" : 'Sit Out'}</span>
                    </button>
                  )}

                  <div className="my-1 border-t border-[#d4af63]/15" />

                  <button
                    type="button"
                    onClick={handleLeaveClick}
                    className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs font-semibold text-[#f5b4bc] hover:bg-[#3a1219] transition cursor-pointer"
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
          {/* Error Toast */}
          {error && (
            <div
              onClick={onClearError}
              className="mx-auto mt-1.5 cursor-pointer rounded-lg border border-[#9e1c2b]/60 bg-[#3a1018]/95 px-4 py-1 text-xs text-[#f7c8ce] shadow-lg"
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
              onSetPeerVolume={voice.setPeerVolume}
              onSetPeerMuted={voice.setPeerMuted}
            />
            <VersionBadge className="absolute bottom-1.5 right-2.5 z-10" />
          </main>

          {/* Bottom Leather Console */}
          <footer className="border-t border-[#d4af63]/20 bg-[#120c09]/95 px-2.5 py-2 sm:px-4 backdrop-blur-md shadow-[0_-10px_30px_rgba(0,0,0,0.6)]">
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
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xs rounded-2xl border border-[#d4af63]/35 bg-gradient-to-b from-[#1e150f] to-[#120c09] p-5 text-center shadow-2xl"
          >
            <h3 className="font-serif-club text-lg font-bold text-[#f3d999]">
              {confirmAction === 'leave' ? 'Leave Table?' : 'Sit Out?'}
            </h3>
            <p className="mt-1.5 text-xs leading-relaxed text-[#cbb99d]">
              {confirmAction === 'leave'
                ? 'You will leave your seat and return to the lobby.'
                : 'You will fold the current hand (if active) and sit out until you return.'}
            </p>
            <div className="mt-5 flex items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={() => setConfirmAction(null)}
                className="flex-1 rounded-xl border border-[#d4af63]/30 bg-[#1b140e] py-2 text-xs font-bold uppercase tracking-wider text-[#dfd2bc] hover:border-[#d4af63]/60 hover:bg-[#261c14] transition cursor-pointer"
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
                  className="flex-1 rounded-xl border border-[#b53042]/60 bg-gradient-to-b from-[#7d1b29] to-[#59111c] py-2 text-xs font-extrabold uppercase tracking-wider text-[#fdf2f4] hover:from-[#922031] hover:to-[#691522] transition cursor-pointer"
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
                  className="btn-brass flex-1 rounded-xl py-2 text-xs font-extrabold uppercase tracking-wider transition cursor-pointer"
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
