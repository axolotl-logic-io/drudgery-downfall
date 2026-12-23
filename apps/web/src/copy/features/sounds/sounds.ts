import type { SoundKind } from "@/domain/features/sounds/sound-kinds.ts";

// The words for the sound effects' switches, in Settings and Timer
// preferences.
const SOUNDS_COPY = {
  heading: "Sounds",
  kinds: {
    timer: "Timer sounds",
    experience: "Experience sounds",
  } satisfies Readonly<Record<SoundKind, string>>,
  hints: {
    timer:
      "A low bell as each work period begins, and a harp as each break begins.",
    experience:
      "A soft chime for experience earned, fuller for a bigger gain, and a slow swell for a new circle.",
  } satisfies Readonly<Record<SoundKind, string>>,
} as const;

export { SOUNDS_COPY };
