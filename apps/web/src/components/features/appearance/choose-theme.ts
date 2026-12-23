import {
  APPEARANCE_PREFERENCE_PATH,
  applyThemePreference,
} from "@/components/features/appearance/theme-choice.ts";
import { findTheme } from "@/components/features/appearance/themes.ts";

// Saves run in order, so the last choice is the one kept.
let latestSave = Promise.resolve();

// Shows the theme at once and saves it for this browser's next visit.
function chooseTheme(name: string): void {
  const theme = findTheme(name);
  if (theme === undefined) {
    return;
  }
  applyThemePreference(theme);
  latestSave = latestSave
    .then(async () => {
      await fetch(APPEARANCE_PREFERENCE_PATH, {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ theme }),
        keepalive: true,
      });
    })
    .catch(() => {
      // Offline, the page still shows the theme until the next visit.
    });
}

export { chooseTheme };
