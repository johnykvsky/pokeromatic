import { useEffect, useRef, useState } from 'react';
import { Send, X } from 'lucide-react';
import { INPUT_LIMITS, sanitizeChatText, type ActionLogEntry } from '@pokeromatic/shared';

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
    <aside className="fixed right-0 top-0 z-40 flex h-full w-80 flex-col border-l border-[#d4af63]/25 bg-[#130d0a]/96 backdrop-blur-md shadow-2xl">
      <div className="flex items-center justify-between border-b border-[#d4af63]/20 px-4 py-3.5">
        <h2 className="font-serif-club text-base font-bold tracking-wide text-[#f0d590]">
          Table Ledger & Chat
        </h2>
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg p-1 text-[#a89882] hover:bg-[#d4af63]/15 hover:text-[#f4ecdc] cursor-pointer"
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
                ? 'rounded-lg border border-[#d4af63]/30 bg-[#2b1e10]/70 px-2.5 py-1.5 text-[#f3d999] font-medium'
                : entry.type === 'chat'
                  ? 'rounded-lg bg-[#1d1510] px-2.5 py-1.5 text-[#f4ecdc]'
                  : entry.type === 'system'
                    ? 'text-[#9a8b78] italic px-1'
                    : 'text-[#d6c7ae] px-1'
            }
          >
            {entry.type === 'chat' && entry.senderName && (
              <span className="mr-1.5 font-bold text-[#e8c97e]">{entry.senderName}:</span>
            )}
            {entry.text}
          </div>
        ))}
        <div ref={endRef} />
      </div>

      <form onSubmit={submit} className="flex gap-2 border-t border-[#d4af63]/20 p-3">
        <input
          type="text"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Message the table..."
          maxLength={INPUT_LIMITS.MAX_CHAT_LENGTH}
          className="flex-1 rounded-lg border border-[#d4af63]/25 bg-[#1a130e] px-3 py-1.5 text-xs text-[#f4ecdc] placeholder-[#7c6d5c] outline-none focus:border-[#e8c97e]"
        />
        <button
          type="submit"
          className="btn-brass rounded-lg px-3 py-1.5 cursor-pointer"
        >
          <Send className="h-3.5 w-3.5" />
        </button>
      </form>
    </aside>
  );
}
