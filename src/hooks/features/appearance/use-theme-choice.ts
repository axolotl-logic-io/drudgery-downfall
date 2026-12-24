import { useSyncExternalStore } from "react";
import {
  readPreferredTheme,
  subscribeToThemeChoice,
} from "@/components/features/appearance/theme-choice.ts";
import {
  DEFAULT_THEME,
  type Theme,
} from "@/components/features/appearance/themes.ts";

function serverTheme(): Theme {
  return DEFAULT_THEME;
}

// The browser's theme, kept current as it changes. A Timer link can change
// what the page shows while the picker edits this.
function useThemeChoice(): Theme {
  return useSyncExternalStore(
    subscribeToThemeChoice,
    readPreferredTheme,
    serverTheme,
  );
}

export { useThemeChoice };
