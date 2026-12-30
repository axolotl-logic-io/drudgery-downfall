import { createBrowserPreferences } from "@/web/shared/browser-preferences.ts";
import { useBrowserPreference } from "@/web/shared/use-browser-preference.ts";

const KEY = "essay:saved-words";
const SAVED_WORDS = createBrowserPreferences((stored) => stored ?? "");

/** Changes each time this browser saves words, in any of its tabs. */
function useSavedWords(): string {
  return useBrowserPreference(SAVED_WORDS, KEY);
}

function noteSavedWords(): void {
  SAVED_WORDS.write(KEY, crypto.randomUUID());
}

export { noteSavedWords, useSavedWords };
