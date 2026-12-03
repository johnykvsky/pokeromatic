export interface AvatarOption {
  id: string;
  label: string;
  /** Kept for compatibility / fallback alt text */
  emoji: string;
  /** Background gradient for the brass medallion interior */
  bgClass: string;
}

export const AVATARS: AvatarOption[] = [
  { id: 'baron', label: 'The Baron', emoji: '🎩', bgClass: 'from-[#2a1f1a] to-[#130d0a]' },
  { id: 'whisky', label: 'Single Malt', emoji: '🥃', bgClass: 'from-[#3a2210] to-[#1a0e06]' },
  { id: 'cigar', label: 'Havana', emoji: '🚬', bgClass: 'from-[#2e1c14] to-[#140c08]' },
  { id: 'ace', label: 'Ace of Spades', emoji: '♠', bgClass: 'from-[#1a2233] to-[#0b101a]' },
  { id: 'duchess', label: 'The Duchess', emoji: '💎', bgClass: 'from-[#3b1522] to-[#1a0910]' },
  { id: 'fox', label: 'Dapper Fox', emoji: '🦊', bgClass: 'from-[#3b2112] to-[#1a0d07]' },
  { id: 'watch', label: 'Timepiece', emoji: '⏱', bgClass: 'from-[#292218] to-[#120e0a]' },
  { id: 'lion', label: 'Heraldic Lion', emoji: '🦁', bgClass: 'from-[#382610] to-[#191006]' },
  { id: 'owl', label: 'The Scholar', emoji: '🦉', bgClass: 'from-[#1c2a24] to-[#0c1411]' },
  { id: 'stag', label: 'Highland Stag', emoji: '🦌', bgClass: 'from-[#152d22] to-[#08150f]' },
  { id: 'crown', label: 'Sovereign', emoji: '👑', bgClass: 'from-[#3d1720] to-[#1b090d]' },
  { id: 'bowtie', label: 'Black Tie', emoji: '🎀', bgClass: 'from-[#241c24] to-[#100b10]' },
  { id: 'compass', label: 'Navigator', emoji: '🧭', bgClass: 'from-[#142736] to-[#08121a]' },
  { id: 'chess', label: 'Grandmaster', emoji: '♔', bgClass: 'from-[#292522] to-[#12100e]' },
  { id: 'bordeaux', label: 'Bordeaux', emoji: '🍷', bgClass: 'from-[#42131d] to-[#1c070c]' },
  { id: 'chips', label: 'High Roller', emoji: '♦', bgClass: 'from-[#1a2d28] to-[#0a1512]' },
];

export function getAvatarById(id: string): AvatarOption {
  return AVATARS.find((a) => a.id === id) ?? AVATARS[0];
}
