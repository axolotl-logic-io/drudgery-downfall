import { z } from "zod";
import { GOLD_DROP, WRITING_GOLD_DROP } from "@/data/features/potions/potions.ts";
import { createBrowserPreferences, parsePreferenceJson } from "@/web/shared/browser-preferences.ts";
import { SOUND_KINDS } from "@/web/shared/constants/sounds.ts";
import type { SoundKind } from "@/web/shared/features/sounds/sound-kinds.ts";

type GoldSound = "small-gain" | "middle-gain" | "large-gain";

type SoundEffect = "break-begins" | "work-begins" | GoldSound;

interface Sound {
  readonly file: string;
  readonly kind: SoundKind;
  readonly volume: number;
}

const SOUNDS: Readonly<Record<SoundEffect, Sound>> = {
  "break-begins": {
    file: "/sounds/harp-2-descending.m4a",
    kind: "timer",
    volume: 0.55,
  },
  "work-begins": {
    file: "/sounds/halloween-stingers-bell-toll.m4a",
    kind: "timer",
    volume: 0.3,
  },
  "small-gain": {
    file: "/sounds/ui-single-set-2-01.m4a",
    kind: "gold",
    volume: 0.35,
  },
  "middle-gain": {
    file: "/sounds/ui-single-swell-up-set-2-01.m4a",
    kind: "gold",
    volume: 0.35,
  },
  "large-gain": {
    file: "/sounds/harp-1-ascending.m4a",
    kind: "gold",
    volume: 0.55,
  },
};

type SoundChoices = Readonly<Record<SoundKind, boolean>>;

const DEFAULT_SOUND_CHOICES: SoundChoices = { timer: true, gold: true };

const SOUND_PREFERENCES_KEY = "sounds";

const SOUND_KIND = z.enum(SOUND_KINDS);

// A choice from before gold had its own sounds is under `experience`.
const STORED_CHOICES = z
  .object({
    timer: z.boolean().catch(DEFAULT_SOUND_CHOICES.timer),
    gold: z.boolean().optional().catch(undefined),
    experience: z.boolean().catch(DEFAULT_SOUND_CHOICES.gold),
  })
  .transform(({ timer, gold, experience }): SoundChoices => ({ timer, gold: gold ?? experience }));

function goldSound(gold: number): GoldSound | undefined {
  if (gold <= 0) {
    return undefined;
  }
  if (gold <= WRITING_GOLD_DROP.most) {
    return "small-gain";
  }
  return gold <= GOLD_DROP.most ? "middle-gain" : "large-gain";
}

const SOUND_PREFERENCES = createBrowserPreferences(
  (stored): SoundChoices =>
    STORED_CHOICES.safeParse(parsePreferenceJson(stored)).data ?? DEFAULT_SOUND_CHOICES,
);

function chooseSound(kind: string, isOn: boolean): void {
  if (!SOUND_KIND.safeParse(kind).success) {
    return;
  }
  SOUND_PREFERENCES.write(
    SOUND_PREFERENCES_KEY,
    JSON.stringify({
      ...SOUND_PREFERENCES.decode(SOUND_PREFERENCES.snapshot(SOUND_PREFERENCES_KEY)),
      [kind]: isOn,
    }),
  );
}

function stayQuiet(): void {
  // The page shows what the sound would have said.
}

async function canPlaySounds(): Promise<boolean> {
  const audio = new Audio();
  const play = audio.play();
  audio.pause();
  try {
    await play;
  } catch (error) {
    return !(error instanceof DOMException && error.name === "NotAllowedError");
  }
  return true;
}

function playSound(effect: SoundEffect | undefined): void {
  if (effect === undefined) {
    return;
  }
  const { file, kind, volume } = SOUNDS[effect];
  if (!SOUND_PREFERENCES.decode(SOUND_PREFERENCES.snapshot(SOUND_PREFERENCES_KEY))[kind]) {
    return;
  }
  try {
    const audio = new Audio(file);
    audio.volume = volume;
    audio.play().catch(stayQuiet);
  } catch {
    stayQuiet();
  }
}

export {
  canPlaySounds,
  chooseSound,
  goldSound,
  playSound,
  SOUND_PREFERENCES,
  SOUND_PREFERENCES_KEY,
  SOUNDS,
  type SoundChoices,
  type SoundEffect,
};
