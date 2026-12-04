import { useEffect, useRef, useState } from 'react';
import { Send, X } from 'lucide-react';
import { INPUT_LIMITS, sanitizeChatText, type ActionLogEntry } from '@pokerosan/shared';

interface SideDrawerProps {
  open: boolean;
  logs: ActionLogEntry[];
  onClose: () => void;
  onSendChat: (text: string) => void;
}

export function SideDrawer({ open, logs, onClose, onSendChat }: SideDrawerProps) {
  const [text, setText] = useState('');
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (open) {
      endRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [logs.length, open]);

  if (!open) return null;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = sanitizeChatText(text);
    if (!cleaned) return;
    onSendChat(cleaned);
    setText('');
  };

  return (
    <aside className="fixed right-0 top-0 z-40 flex h-full w-80 flex-col border-l border-[var(--border-default)] bg-[var(--chat-bg)] shadow-[var(--shadow-popover)]">
      <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-4 py-3">
        <h2 className="text-sm font-bold text-[var(--text-primary)]">Table Ledger &amp; Chat</h2>
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg p-1 text-[var(--text-secondary)] hover:bg-[var(--bg-surface-hover)] hover:text-[var(--text-primary)] cursor-pointer"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-1.5 text-xs">
        {logs.map((entry) => (
          <div
            key={entry.id}
            className={
              entry.type === 'win'
                ? 'rounded-lg border border-[var(--accent-border)] bg-[var(--chat-msg-mine-bg)] px-2.5 py-1.5 font-semibold text-[var(--accent-text)]'
                : entry.type === 'chat'
                  ? 'rounded-lg bg-[var(--chat-msg-bg)] px-2.5 py-1.5 text-[var(--text-primary)]'
                  : entry.type === 'system'
                    ? 'px-1 italic text-[var(--text-muted)]'
                    : 'px-1 text-[var(--text-secondary)]'
            }
          >
            {entry.type === 'chat' && entry.senderName && (
              <span className="mr-1.5 font-bold text-[var(--accent-text)]">
                {entry.senderName}:
              </span>
            )}
            {entry.text}
          </div>
        ))}
        <div ref={endRef} />
      </div>

      <form
        onSubmit={submit}
        className="flex gap-2 border-t border-[var(--border-subtle)] bg-[var(--chat-composer-bg)] p-3"
      >
        <input
          type="text"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Message the table..."
          maxLength={INPUT_LIMITS.MAX_CHAT_LENGTH}
          className="flex-1 rounded-lg border border-[var(--border-default)] bg-[var(--bg-input)] px-3 py-1.5 text-xs text-[var(--text-primary)] placeholder-[var(--text-muted)] outline-none focus:border-[var(--accent)]"
        />
        <button type="submit" className="btn-primary rounded-lg px-3 py-1.5 cursor-pointer">
          <Send className="h-3.5 w-3.5" />
        </button>
      </form>
    </aside>
  );
}
