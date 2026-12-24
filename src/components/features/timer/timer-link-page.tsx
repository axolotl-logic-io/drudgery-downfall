import type { JSX, ReactNode } from "react";
import { TimerLayout } from "@/components/features/timer/timer-layout.tsx";
import { TimerSidePanel } from "@/components/features/timer/timer-side-panel.tsx";
import { TIMER_MODE_PARAM } from "@/constants/features/timer/timer.ts";
import { isTimerFocus } from "@/util/features/timer/timer-path.ts";

// The page a timer link opens, in the mode its query asks for. A link that
// names no timer keeps the mode, since the header reads it too.
function TimerLinkPage({
  query,
  running = false,
  children,
}: {
  readonly query: Awaited<PageProps<"/timer/[...invalid]">["searchParams"]>;
  readonly running?: boolean;
  readonly children: ReactNode;
}): JSX.Element {
  const timerOnly = isTimerFocus(query[TIMER_MODE_PARAM]);
  return (
    <>
      <TimerLayout running={running} focus={timerOnly}>
        {children}
      </TimerLayout>
      {timerOnly && <TimerSidePanel />}
    </>
  );
}

export { TimerLinkPage };
