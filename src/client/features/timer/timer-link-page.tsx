import type { JSX, ReactNode } from "react";
import { TimerLayout } from "@/client/features/timer/timer-layout.tsx";
import { TIMER_MODE_PARAM } from "@/shared/constants/timer.ts";
import { isTimerFocus } from "@/shared/features/timer/timer-path.ts";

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
