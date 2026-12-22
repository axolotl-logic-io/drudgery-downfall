import { useBrowserPreference } from "@/client/hooks/use-browser-preference.ts";
import {
  SOUND_PREFERENCES,
  SOUND_PREFERENCES_KEY,
  type SoundChoices,
} from "@/client/shared/sound-effects.ts";

function useSoundChoices(): SoundChoices {
  return useBrowserPreference(SOUND_PREFERENCES, SOUND_PREFERENCES_KEY);
}

export { useSoundChoices };
