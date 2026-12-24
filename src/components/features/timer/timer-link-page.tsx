import type { JSX, ReactNode } from "react";
import {
  parseTimerTheme,
  TIMER_THEME_PARAM,
} from "@/components/features/appearance/theme-choice.ts";
import { TimerLinkTheme } from "@/components/features/appearance/timer-link-theme.tsx";
import { TimerLayout } from "@/components/features/timer/timer-layout.tsx";
import { TimerSidePanel } from "@/components/features/timer/timer-side-panel.tsx";
import { TIMER_MODE_PARAM } from "@/constants/features/timer/timer.ts";
import { isTimerFocus } from "@/util/features/timer/timer-path.ts";

// The page a timer link opens, in the theme and mode its query asks for. A
// link that names no timer keeps both, since the header reads the mode too.
function TimerLinkPage({
  query,
  running = false,
  children,
}: {
  readonly query: Awaited<PageProps<"/timer/[...invalid]">["searchParams"]>;
  readonly running?: boolean;
  readonly children: ReactNode;
}): JSX.Element {
  const theme = parseTimerTheme(query[TIMER_THEME_PARAM]);
  const timerOnly = isTimerFocus(query[TIMER_MODE_PARAM]);
  return (
    <>
      <TimerLayout running={running} focus={timerOnly}>
        {theme !== undefined && <TimerLinkTheme theme={theme} />}
        {children}
      </TimerLayout>
      {timerOnly && <TimerSidePanel />}
    </>
  );
}

export { TimerLinkPage };
