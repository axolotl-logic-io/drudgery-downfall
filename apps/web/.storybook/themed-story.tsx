import type { ReactNode } from "react";
import { useEffect } from "react";
import { HeaderPanel } from "@/client/features/site/header-panel-control.tsx";
import { NotificationProvider } from "@/client/features/site/notification.tsx";
import { themeAttributes } from "@/shared/presentation/themes/theme-choice.ts";
import { THEME_FONT_VARIABLES } from "@/shared/presentation/themes/theme-fonts.ts";
import type { Theme } from "@/shared/presentation/themes/themes.ts";

const FONT_CLASSES = THEME_FONT_VARIABLES.split(" ");

function ThemedStory({
  theme,
  children,
}: {
  readonly theme: Theme;
  readonly children: ReactNode;
}): ReactNode {
  useEffect(() => {
    const root = document.documentElement;
    const previousTheme = root.getAttribute("data-theme");
    const previousTimerFace = root.getAttribute("data-timer-face");
    const previousPreferredTheme = root.getAttribute("data-preferred-theme");
    for (const [name, value] of Object.entries(themeAttributes(theme))) {
      root.setAttribute(name, value);
    }
    root.classList.add(...FONT_CLASSES);
    return (): void => {
      for (const [name, value] of [
        ["data-theme", previousTheme],
        ["data-timer-face", previousTimerFace],
        ["data-preferred-theme", previousPreferredTheme],
      ] as const) {
        if (value === null) {
          root.removeAttribute(name);
        } else {
          root.setAttribute(name, value);
        }
      }
      root.classList.remove(...FONT_CLASSES);
    };
  }, [theme]);
  return (
    <NotificationProvider>
      <HeaderPanel>{children}</HeaderPanel>
    </NotificationProvider>
  );
}

export { ThemedStory };
