import type { JSX, ReactNode } from "react";
import { TimerLayout } from "@/components/features/timer/timer-layout.tsx";
import { TIMER_MODE_PARAM } from "@/constants/features/timer/timer.ts";
import { isTimerFocus } from "@/util/features/timer/timer-path.ts";

// The page of a timer link that names no timer, in the mode its query asks
// for, since the header reads the mode too.
function TimerLinkPage({
  query,
  children,
}: {
  readonly query: Awaited<PageProps<"/timer/[...invalid]">["searchParams"]>;
  readonly children: ReactNode;
}): JSX.Element {
  return (
    <TimerLayout focus={isTimerFocus(query[TIMER_MODE_PARAM])}>
      {children}
    </TimerLayout>
  );
}

export { TimerLinkPage };
