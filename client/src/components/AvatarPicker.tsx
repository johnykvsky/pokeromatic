import { AVATARS, getAvatarById } from '@pokeromatic/shared';
import { ClubAvatarArt } from './ClubAvatarArt';

interface AvatarPickerProps {
  selectedId: string;
  onSelect: (id: string) => void;
}

export function AvatarPicker({ selectedId, onSelect }: AvatarPickerProps) {
  const selected = getAvatarById(selectedId);

  return (
    <div className="space-y-2.5">
      <div className="grid grid-cols-8 gap-2">
        {AVATARS.map((av) => {
          const active = av.id === selected.id;
          return (
            <button
              key={av.id}
              type="button"
              title={av.label}
              onClick={() => onSelect(av.id)}
              className={`flex h-11 w-11 items-center justify-center rounded-full bg-gradient-to-br ${av.bgClass} p-1 border transition-all cursor-pointer ${
                active
                  ? 'scale-110 border-[#f0d590] ring-2 ring-[#d4af63]/80 ring-offset-2 ring-offset-[#140e0b] shadow-lg shadow-[#d4af63]/20'
                  : 'border-[#d4af63]/30 opacity-75 hover:opacity-100 hover:scale-105 hover:border-[#d4af63]/70'
              }`}
            >
              <ClubAvatarArt id={av.id} />
            </button>
          );
        })}
      </div>
      <div className="text-xs text-[#b5a38e]">
        Emblem: <span className="font-serif-club font-semibold text-[#e8c97e]">{selected.label}</span>
      </div>
    </div>
  );
}
