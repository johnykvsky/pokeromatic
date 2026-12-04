import { AVATARS, getAvatarById } from '@pokerosan/shared';
import { ClubAvatarArt } from './ClubAvatarArt';

interface AvatarPickerProps {
  selectedId: string;
  onSelect: (id: string) => void;
}

export function AvatarPicker({ selectedId, onSelect }: AvatarPickerProps) {
  const selected = getAvatarById(selectedId);

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold text-[var(--text-secondary)]">Club Emblem</span>
        <span className="text-xs font-semibold text-[var(--accent-text)]">{selected.label}</span>
      </div>
      <div className="grid grid-cols-4 sm:grid-cols-8 gap-2">
        {AVATARS.map((av) => {
          const active = av.id === selected.id;
          return (
            <button
              key={av.id}
              type="button"
              title={av.label}
              onClick={() => onSelect(av.id)}
              className={`flex aspect-square w-full items-center justify-center rounded-full border p-1 transition-all cursor-pointer ${
                active
                  ? 'scale-105 border-[var(--accent)] bg-[var(--bg-surface)] ring-3 ring-[var(--accent-soft)] opacity-100'
                  : 'border-[var(--border-subtle)] bg-[var(--avatar-bg)] opacity-85 hover:opacity-100 hover:-translate-y-0.5 hover:border-[var(--border-strong)]'
              }`}
            >
              <ClubAvatarArt id={av.id} />
            </button>
          );
        })}
      </div>
    </div>
  );
}
