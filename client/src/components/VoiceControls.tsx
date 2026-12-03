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
        className="hidden sm:inline-block rounded-lg border border-[#d4af63]/15 bg-[#18110c] px-2.5 py-1.5 text-xs text-[#6f6152] cursor-not-allowed"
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
          className="flex items-center gap-1.5 rounded-lg border border-[#2f855a]/50 bg-[#124530] px-2 sm:px-3 py-1.5 text-xs font-semibold text-[#d7f5e5] hover:bg-[#17573d] transition cursor-pointer"
        >
          <Mic className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Join Voice</span>
        </button>
        {voiceError && <span className="hidden sm:inline text-xs text-[#e58c96]">{voiceError}</span>}
      </div>
    );
  }

  return (
    <div className="flex items-center gap-1 sm:gap-1.5">
      <button
        type="button"
        onClick={onToggleMute}
        title={isMuted ? 'Unmute microphone' : 'Mute microphone'}
        className={`flex items-center gap-1.5 rounded-lg border px-2 sm:px-2.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
          isMuted
            ? 'border-[#9e1c2b]/60 bg-[#5c1622] text-[#fbe4e7] hover:bg-[#701c2a]'
            : 'border-[#2f855a]/60 bg-[#145238] text-[#e6faef] hover:bg-[#1a6847]'
        }`}
      >
        {isMuted ? <MicOff className="h-3.5 w-3.5" /> : <Mic className="h-3.5 w-3.5" />}
        <span className="hidden sm:inline">{isMuted ? 'Muted' : 'Mic On'}</span>
      </button>

      <button
        type="button"
        onClick={onTogglePtt}
        title="Push-to-Talk (hold Spacebar)"
        className={`hidden sm:flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
          pttEnabled
            ? 'border-[#e8c97e] bg-[#332412] text-[#f5dc99]'
            : 'border-[#d4af63]/20 bg-[#1b140e] text-[#cfc0a7] hover:border-[#d4af63]/50 hover:bg-[#241a12]'
        }`}
      >
        <Radio className="h-3.5 w-3.5" />
        PTT
      </button>

      {devices.length > 1 && (
        <select
          value={selectedDeviceId}
          onChange={(e) => onSelectDevice(e.target.value)}
          className="hidden sm:block max-w-[130px] rounded-lg border border-[#d4af63]/20 bg-[#1b140e] px-2 py-1 text-xs text-[#e8dcc4] outline-none"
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
        className="rounded-lg border border-[#d4af63]/20 bg-[#1b140e] p-1.5 text-[#a89882] hover:border-[#8f2433]/60 hover:bg-[#3a1219] hover:text-[#f5b4bc] cursor-pointer"
      >
        <PhoneOff className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}
