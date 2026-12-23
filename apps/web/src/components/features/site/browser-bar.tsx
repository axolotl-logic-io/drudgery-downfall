"use client";

import { type JSX, useSyncExternalStore } from "react";
import {
  readAppliedTheme,
  subscribeToThemeChoice,
} from "@/components/features/appearance/theme-choice.ts";
import { THEMES, type Theme } from "@/components/features/appearance/themes.ts";
import { BROWSER_BAR_COLORS } from "@/components/features/site/browser-bar-colors.ts";

// Colours the browser's own bar like the page: the theme the page names, or
// the device's while it names none. React puts the tags in <head>.
function BrowserBar({
  initial,
}: {
  // The theme the server rendered the page with.
  readonly initial: Theme | undefined;
}): JSX.Element {
  const theme = useSyncExternalStore(
    subscribeToThemeChoice,
    readAppliedTheme,
    () => initial,
  );
  if (theme !== undefined) {
    return <meta content={BROWSER_BAR_COLORS[theme]} name="theme-color" />;
  }
  return (
    <>
      {THEMES.map((mode) => (
        <meta
          content={BROWSER_BAR_COLORS[mode]}
          key={mode}
          media={`(prefers-color-scheme: ${mode})`}
          name="theme-color"
        />
      ))}
    </>
  );
}

export { BrowserBar };
