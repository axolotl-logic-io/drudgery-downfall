"use client";

import { useLayoutEffect } from "react";
import { applyThemeOverride } from "@/shared/presentation/themes/theme-choice.ts";
import type { Theme } from "@/shared/presentation/themes/themes.ts";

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
