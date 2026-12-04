import { Mic, MicOff, PhoneOff, Radio } from 'lucide-react';

interface VoiceControlsProps {
  isHttpsSupported: boolean;
  isVoiceJoined: boolean;
  isMuted: boolean;
  pttEnabled: boolean;
  devices: MediaDeviceInfo[];
  selectedDeviceId: string;
  voiceError: string | null;
  onJoinVoice: () => void;
  onLeaveVoice: () => void;
  onToggleMute: () => void;
  onTogglePtt: () => void;
  onSelectDevice: (id: string) => void;
}

export function VoiceControls({
  isHttpsSupported,
  isVoiceJoined,
  isMuted,
  pttEnabled,
  devices,
  selectedDeviceId,
  voiceError,
  onJoinVoice,
  onLeaveVoice,
  onToggleMute,
  onTogglePtt,
  onSelectDevice,
}: VoiceControlsProps) {
  if (!isHttpsSupported) {
    return (
      <span
        title="Voice requires HTTPS (or localhost)"
        className="hidden sm:inline-flex h-8 items-center rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] px-2.5 text-xs text-[var(--text-muted)] cursor-not-allowed"
      >
        Voice (HTTPS only)
      </span>
    );
  }

  if (!isVoiceJoined) {
    return (
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onJoinVoice}
          title="Join Voice"
          className="inline-flex h-8 items-center gap-1.5 rounded-[9px] border border-[var(--success-border)] bg-[var(--success-soft)] px-2 sm:px-2.5 text-xs font-semibold text-[var(--success-text)] hover:brightness-95 transition cursor-pointer"
        >
          <Mic className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Join Voice</span>
        </button>
        {voiceError && (
          <span className="hidden sm:inline text-xs font-medium text-[var(--danger-text)]">
            {voiceError}
          </span>
        )}
      </div>
    );
  }

  return (
    <div className="flex items-center gap-1 sm:gap-1.5">
      <button
        type="button"
        onClick={onToggleMute}
        title={isMuted ? 'Unmute microphone' : 'Mute microphone'}
        className={`inline-flex h-8 items-center gap-1.5 rounded-[9px] border px-2 sm:px-2.5 text-xs font-semibold transition cursor-pointer ${
          isMuted
            ? 'border-[var(--danger-border)] bg-[var(--danger-soft)] text-[var(--danger-text)]'
            : 'border-[var(--success-border)] bg-[var(--success-soft)] text-[var(--success-text)]'
        }`}
      >
        {isMuted ? <MicOff className="h-3.5 w-3.5" /> : <Mic className="h-3.5 w-3.5" />}
        <span className="hidden sm:inline">{isMuted ? 'Muted' : 'Mic On'}</span>
      </button>

      <button
        type="button"
        onClick={onTogglePtt}
        title="Push-to-Talk (hold Spacebar)"
        className={`hidden sm:inline-flex h-8 items-center gap-1 rounded-[9px] border px-2.5 text-xs font-semibold transition cursor-pointer ${
          pttEnabled
            ? 'border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent-text)]'
            : 'border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] text-[var(--text-secondary)] hover:border-[var(--border-default)] hover:bg-[var(--bg-surface-hover)] hover:text-[var(--text-primary)]'
        }`}
      >
        <Radio className="h-3.5 w-3.5" />
        PTT
      </button>

      {devices.length > 1 && (
        <select
          value={selectedDeviceId}
          onChange={(e) => onSelectDevice(e.target.value)}
          className="hidden sm:block h-8 max-w-[130px] rounded-[9px] border border-[var(--border-default)] bg-[var(--bg-input)] px-2 text-xs text-[var(--text-primary)] outline-none"
        >
          {devices.map((d, i) => (
            <option key={d.deviceId} value={d.deviceId}>
              {d.label || `Mic ${i + 1}`}
            </option>
          ))}
        </select>
      )}

      <button
        type="button"
        onClick={onLeaveVoice}
        title="Leave Voice"
        className="inline-flex h-8 w-8 items-center justify-center rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] text-[var(--text-secondary)] hover:border-[var(--danger-border)] hover:bg-[var(--danger-soft)] hover:text-[var(--danger-text)] transition cursor-pointer"
      >
        <PhoneOff className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}
