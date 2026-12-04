import { MicOff } from 'lucide-react';
import { getAvatarById } from '@pokerosan/shared';
import { ClubAvatarArt } from './ClubAvatarArt';

interface AvatarBadgeProps {
  avatarId: string;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  isSpeaking?: boolean;
  isVoiceJoined?: boolean;
  isMuted?: boolean;
  desaturated?: boolean;
}

export function AvatarBadge({
  avatarId,
  size = 'md',
  isSpeaking = false,
  isVoiceJoined = false,
  isMuted = false,
  desaturated = false,
}: AvatarBadgeProps) {
  const avatar = getAvatarById(avatarId);
  const sizeClass =
    size === 'xs'
      ? 'h-6 w-6 p-0.5'
      : size === 'sm'
        ? 'h-8 w-8 p-0.5'
        : size === 'lg'
          ? 'h-14 w-14 p-1.5'
          : 'h-10 w-10 p-1';

  return (
    <div className="relative inline-flex shrink-0">
      <div
        title={avatar.label}
        className={`flex items-center justify-center rounded-full border border-[var(--avatar-ring)] bg-[var(--avatar-bg)] select-none transition ${sizeClass} ${
          isSpeaking ? 'speaking-ring' : ''
        }`}
      >
        <ClubAvatarArt
          id={avatar.id}
          className={`h-full w-full ${desaturated ? 'grayscale-[0.7]' : ''}`}
        />
      </div>
      {isVoiceJoined && isMuted && (
        <span
          title="Muted"
          className="absolute -bottom-0.5 -right-0.5 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-[var(--danger)] text-white ring-2 ring-[var(--bg-surface)]"
        >
          <MicOff className="h-2 w-2" />
        </span>
      )}
      {isVoiceJoined && !isMuted && (
        <span
          title="Voice connected"
          className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full bg-[var(--accent)] ring-2 ring-[var(--bg-surface)]"
        />
      )}
    </div>
  );
}
