import {
  SOUND_PREFERENCES,
  SOUND_PREFERENCES_KEY,
  type SoundChoices,
} from "@/client/features/sounds/sound-effects.ts";
import { useBrowserPreference } from "@/client/shared/use-browser-preference.ts";

function useSoundChoices(): SoundChoices {
  return useBrowserPreference(SOUND_PREFERENCES, SOUND_PREFERENCES_KEY);
}

export { useSoundChoices };
