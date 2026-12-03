import { useEffect, useRef, useState } from 'react';
import { MessageSquare, ScrollText, Send, Users, X } from 'lucide-react';
import {
  INPUT_LIMITS,
  sanitizeChatText,
  type ActionLogEntry,
  type ChatMessage,
} from '@pokeromatic/shared';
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
    <aside className="fixed top-0 right-0 z-40 flex h-dvh w-[min(20rem,100vw)] flex-col overflow-hidden border-l border-[#d4af63]/20 bg-[#120c09]/96 backdrop-blur-md shadow-2xl lg:static lg:z-auto lg:h-auto lg:w-80 lg:shrink-0">
      {/* Header Tabs */}
      <div className="flex items-center justify-between border-b border-[#d4af63]/20 px-2.5 py-2">
        <div className="flex items-center gap-1 rounded-lg bg-[#1a130e] p-0.5">
          <button
            type="button"
            onClick={() => setTab('chat')}
            className={`flex items-center gap-1.5 rounded-md px-3 py-1 text-xs font-bold transition cursor-pointer ${
              tab === 'chat'
                ? 'bg-[#2c2013] text-[#f3d999] shadow-sm'
                : 'text-[#9c8c77] hover:text-[#f4ecdc]'
            }`}
          >
            <MessageSquare className="h-3.5 w-3.5" />
            Chat
            {unreadOnLog > 0 && (
              <span className="rounded-full bg-[#d4af63] px-1.5 text-[10px] font-extrabold text-[#181009]">
                {unreadOnLog}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => setTab('log')}
            className={`flex items-center gap-1.5 rounded-md px-3 py-1 text-xs font-bold transition cursor-pointer ${
              tab === 'log'
                ? 'bg-[#2c2013] text-[#f3d999] shadow-sm'
                : 'text-[#9c8c77] hover:text-[#f4ecdc]'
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
          className="rounded-lg p-1 text-[#a89882] hover:bg-[#d4af63]/15 hover:text-[#f4ecdc] cursor-pointer"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Messages / Log Body (top-to-bottom, most recent at bottom) */}
      {tab === 'chat' ? (
        <>
          <div className="flex-1 overflow-y-auto px-3 py-3">
            {chatMessages.length === 0 ? (
              <div className="flex h-full flex-col items-center justify-center text-center text-xs text-[#7c6d5c] px-4">
                <MessageSquare className="mb-2 h-6 w-6 text-[#d4af63]/35" />
                <p className="font-medium text-[#a89882]">Table chat is open</p>
                <p className="mt-1">Say hello to the table below.</p>
              </div>
            ) : (
              <div className="flex flex-col gap-2.5">
                {chatMessages.map((msg) => {
                  if (msg.isCrowd || msg.senderId === 'crowd') {
                    return (
                      <div
                        key={msg.id}
                        className="rounded-xl border border-[#d4af63]/35 bg-gradient-to-r from-[#28190e]/95 via-[#1f130c]/95 to-[#28190e]/95 px-3 py-2 shadow-sm"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#e8c97e]/45 bg-[#3a2512] px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-[#f3d999]">
                            <Users className="h-3 w-3 text-[#e8c97e]" />
                            Crowd
                          </span>
                          <span className="tabular-nums-club shrink-0 text-[10px] text-[#857562]">
                            {formatTime(msg.timestamp)}
                          </span>
                        </div>
                        <p className="mt-1.5 break-words text-[13px] italic leading-snug text-[#f5e7c8]">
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
                          ? 'border-[#d4af63]/30 bg-[#231911]'
                          : 'border-[#d4af63]/12 bg-[#18110c]'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <AvatarBadge avatarId={msg.avatarId} size="sm" />
                        <div className="min-w-0 flex-1 flex items-baseline justify-between gap-2">
                          <span
                            className={`truncate text-xs font-bold ${
                              isMine ? 'text-[#f3d999]' : 'text-[#f4ecdc]'
                            }`}
                          >
                            {msg.senderName}
                          </span>
                          <span className="tabular-nums-club shrink-0 text-[10px] text-[#857562]">
                            {formatTime(msg.timestamp)}
                          </span>
                        </div>
                      </div>
                      <p className="mt-1.5 break-words text-[13px] leading-snug text-[#ede3d2]">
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
            className="flex shrink-0 items-center gap-2 border-t border-[#d4af63]/20 bg-[#140e0a] px-3 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]"
          >
            <input
              type="text"
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Write a message..."
              maxLength={INPUT_LIMITS.MAX_CHAT_LENGTH}
              className="min-w-0 flex-1 rounded-xl border border-[#d4af63]/25 bg-[#1b140e] px-3 py-2 text-sm text-[#f4ecdc] placeholder-[#7c6d5c] outline-none focus:border-[#e8c97e]"
            />
            <button
              type="submit"
              disabled={!text.trim()}
              title="Send message"
              className="btn-brass flex h-9 w-9 shrink-0 items-center justify-center rounded-xl disabled:opacity-40 cursor-pointer"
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
                  ? 'rounded-lg border border-[#d4af63]/30 bg-[#2b1e10]/70 px-2.5 py-1.5 text-[#f3d999] font-medium'
                  : entry.type === 'system'
                    ? 'text-[#9a8b78] italic px-1'
                    : 'text-[#d6c7ae] px-1'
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
