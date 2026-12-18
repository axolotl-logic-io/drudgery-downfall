// The kinds of sound the user switches on or off.
const SOUND_KINDS = ["timer", "experience"] as const;
type SoundKind = (typeof SOUND_KINDS)[number];

export type { SoundKind };
export { SOUND_KINDS };
