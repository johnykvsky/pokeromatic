import { MicOff } from 'lucide-react';
import { getAvatarById } from '@pokeromatic/shared';
import { ClubAvatarArt } from './ClubAvatarArt';

interface AvatarBadgeProps {
  avatarId: string;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  isSpeaking?: boolean;
  isVoiceJoined?: boolean;
  isMuted?: boolean;
}

export function AvatarBadge({
  avatarId,
  size = 'md',
  isSpeaking = false,
  isVoiceJoined = false,
  isMuted = false,
}: AvatarBadgeProps) {
  const avatar = getAvatarById(avatarId);
  const sizeClass =
    size === 'xs'
      ? 'h-6 w-6 p-0.5'
      : size === 'sm'
        ? 'h-9 w-9 p-1'
        : size === 'lg'
          ? 'h-14 w-14 p-1.5'
          : 'h-11 w-11 p-1';

  return (
    <div className="relative inline-flex shrink-0">
      <div
        title={avatar.label}
        className={`flex items-center justify-center rounded-full bg-gradient-to-br ${avatar.bgClass} ${sizeClass} border-2 border-[#d4af63]/65 ring-1 ring-black/70 shadow-md select-none ${
          isSpeaking ? 'speaking-ring' : ''
        }`}
      >
        <ClubAvatarArt id={avatar.id} />
      </div>
      {isVoiceJoined && isMuted && (
        <span
          title="Muted"
          className="absolute -bottom-0.5 -right-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-[#8f1c2b] text-[#faf5e9] ring-2 ring-[#16100c]"
        >
          <MicOff className="h-2.5 w-2.5" />
        </span>
      )}
    </div>
  );
}
