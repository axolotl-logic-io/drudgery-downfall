import type { JSX } from "react";
import { InvalidTimer } from "@/web/features/timer/timer-display.tsx";
import { TimerLayout } from "@/web/features/timer/timer-layout.tsx";

/** What a timer link that names no timer opens. */
function InvalidTimerPage({ focus }: { readonly focus: boolean }): JSX.Element {
  return (
    <TimerLayout focus={focus}>
      <InvalidTimer />
    </TimerLayout>
  );
}

export { InvalidTimerPage };
