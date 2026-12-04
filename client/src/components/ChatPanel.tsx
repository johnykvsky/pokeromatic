import { useEffect, useRef, useState } from 'react';
import { MessageSquare, ScrollText, Send, Users, X } from 'lucide-react';
import {
  INPUT_LIMITS,
  sanitizeChatText,
  type ActionLogEntry,
  type ChatMessage,
} from '@pokerosan/shared';
import { AvatarBadge } from './AvatarBadge';

interface ChatPanelProps {
  chatMessages: ChatMessage[];
  logs: ActionLogEntry[];
  myPlayerId: string | null;
  onClose: () => void;
  onSendChat: (text: string) => void;
}

function formatTime(ts: number): string {
  const d = new Date(ts);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

export function ChatPanel({
  chatMessages,
  logs,
  myPlayerId,
  onClose,
  onSendChat,
}: ChatPanelProps) {
  const [tab, setTab] = useState<'chat' | 'log'>('chat');
  const [text, setText] = useState('');
  const [seenChatCount, setSeenChatCount] = useState(chatMessages.length);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (tab === 'chat') {
      setSeenChatCount(chatMessages.length);
    }
  }, [tab, chatMessages.length]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatMessages.length, logs.length, tab]);

  const unreadOnLog = tab === 'log' ? Math.max(0, chatMessages.length - seenChatCount) : 0;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = sanitizeChatText(text);
    if (!cleaned) return;
    onSendChat(cleaned);
    setText('');
  };

  return (
    <aside className="fixed top-0 right-0 z-40 flex h-dvh w-[min(19.5rem,100vw)] flex-col overflow-hidden border-l border-[var(--border-default)] bg-[var(--chat-bg)] shadow-[var(--shadow-popover)] lg:static lg:z-auto lg:h-auto lg:w-[304px] lg:shrink-0 lg:shadow-none">
      {/* Header Tabs */}
      <div className="flex h-[46px] shrink-0 items-center justify-between border-b border-[var(--border-subtle)] px-2.5">
        <div className="flex items-center gap-0.5 rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] p-0.5">
          <button
            type="button"
            onClick={() => setTab('chat')}
            className={`flex items-center gap-1.5 rounded-[7px] px-2.5 py-1 text-xs font-semibold transition cursor-pointer ${
              tab === 'chat'
                ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-[var(--shadow-sm)]'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            <MessageSquare className="h-3.5 w-3.5" />
            Chat
            {unreadOnLog > 0 && (
              <span className="rounded-full bg-[var(--accent)] px-1.5 text-[10px] font-bold text-white">
                {unreadOnLog}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => setTab('log')}
            className={`flex items-center gap-1.5 rounded-[7px] px-2.5 py-1 text-xs font-semibold transition cursor-pointer ${
              tab === 'log'
                ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-[var(--shadow-sm)]'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            <ScrollText className="h-3.5 w-3.5" />
            Log
          </button>
        </div>

        <button
          type="button"
          onClick={onClose}
          title="Hide panel"
          className="rounded-lg p-1 text-[var(--text-secondary)] hover:bg-[var(--bg-surface-hover)] hover:text-[var(--text-primary)] transition cursor-pointer"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Messages / Log Body */}
      {tab === 'chat' ? (
        <>
          <div className="flex-1 overflow-y-auto px-3 py-3">
            {chatMessages.length === 0 ? (
              <div className="flex h-full flex-col items-center justify-center text-center text-xs text-[var(--text-muted)] px-4">
                <MessageSquare className="mb-2 h-6 w-6 opacity-50" />
                <p className="font-semibold text-[var(--text-secondary)]">Table chat is open</p>
                <p className="mt-1">Say hello to the table below.</p>
              </div>
            ) : (
              <div className="flex flex-col gap-2">
                {chatMessages.map((msg) => {
                  if (msg.isCrowd || msg.senderId === 'crowd') {
                    return (
                      <div
                        key={msg.id}
                        className="rounded-xl border border-[var(--chat-msg-crowd-border)] bg-[var(--chat-msg-crowd-bg)] px-2.5 py-2"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-wider text-[var(--gold-text)]">
                            <Users className="h-3 w-3" />
                            Crowd
                          </span>
                          <span className="tabular-nums-club shrink-0 text-[10.5px] text-[var(--text-muted)]">
                            {formatTime(msg.timestamp)}
                          </span>
                        </div>
                        <p className="mt-1 break-words text-[12.5px] italic leading-snug text-[var(--text-primary)]">
                          &ldquo;{msg.text}&rdquo;
                        </p>
                      </div>
                    );
                  }

                  const isMine = msg.senderId === myPlayerId;
                  return (
                    <div
                      key={msg.id}
                      className={`rounded-xl border px-2.5 py-2 ${
                        isMine
                          ? 'border-[var(--accent-border)] bg-[var(--chat-msg-mine-bg)]'
                          : 'border-[var(--border-subtle)] bg-[var(--chat-msg-bg)]'
                      }`}
                    >
                      <div className="flex items-center gap-1.5">
                        <AvatarBadge avatarId={msg.avatarId} size="xs" />
                        <div className="min-w-0 flex-1 flex items-baseline justify-between gap-2">
                          <span
                            className={`truncate text-xs font-bold ${
                              isMine ? 'text-[var(--accent-text)]' : 'text-[var(--text-primary)]'
                            }`}
                          >
                            {msg.senderName}
                          </span>
                          <span className="tabular-nums-club shrink-0 text-[10.5px] text-[var(--text-muted)]">
                            {formatTime(msg.timestamp)}
                          </span>
                        </div>
                      </div>
                      <p className="mt-1 break-words text-[12.5px] leading-snug text-[var(--text-primary)]">
                        {msg.text}
                      </p>
                    </div>
                  );
                })}
                <div ref={bottomRef} />
              </div>
            )}
          </div>

          {/* Chat Input anchored at bottom */}
          <form
            onSubmit={submit}
            className="flex shrink-0 items-center gap-2 border-t border-[var(--border-subtle)] bg-[var(--chat-composer-bg)] px-3 pt-2.5 pb-[max(0.625rem,env(safe-area-inset-bottom))]"
          >
            <input
              type="text"
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Write a message..."
              maxLength={INPUT_LIMITS.MAX_CHAT_LENGTH}
              className="h-9 min-w-0 flex-1 rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-input)] px-3 text-[12.5px] text-[var(--text-primary)] placeholder-[var(--text-muted)] outline-none transition focus:border-[var(--accent)] focus:ring-3 focus:ring-[var(--accent-soft)]"
            />
            <button
              type="submit"
              disabled={!text.trim()}
              title="Send message"
              className="btn-primary flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] disabled:opacity-45 cursor-pointer"
            >
              <Send className="h-4 w-4" />
            </button>
          </form>
        </>
      ) : (
        <div className="flex-1 overflow-y-auto p-3 space-y-1.5 text-xs">
          {logs.map((entry) => (
            <div
              key={entry.id}
              className={
                entry.type === 'win'
                  ? 'rounded-[9px] border border-[var(--accent-border)] bg-[var(--chat-msg-mine-bg)] px-2.5 py-1.5 font-semibold text-[var(--accent-text)]'
                  : entry.type === 'system'
                    ? 'px-1 italic text-[var(--text-muted)]'
                    : 'px-1 text-[var(--text-secondary)]'
              }
            >
              {entry.text}
            </div>
          ))}
          <div ref={bottomRef} />
        </div>
      )}
    </aside>
  );
}
