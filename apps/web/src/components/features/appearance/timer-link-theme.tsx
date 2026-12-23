"use client";

import { useLayoutEffect } from "react";
import { applyThemeOverride } from "@/components/features/appearance/theme-choice.ts";
import type { Theme } from "@/components/features/appearance/themes.ts";

// Only the visible Timer can hold a link override. The router may keep
// the Timer mounted in a hidden Activity after the user leaves.
function TimerLinkTheme({ theme }: { readonly theme: Theme }): null {
  useLayoutEffect(() => {
    applyThemeOverride(theme);
    return (): void => {
      applyThemeOverride(undefined);
    };
  }, [theme]);
  return null;
}

export { TimerLinkTheme };
