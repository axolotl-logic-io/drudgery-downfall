import type { JSX, ReactNode } from "react";
import { mergeClasses } from "@/components/base/merge-classes.ts";

// An idle Timer and invalid links use a reading column. A running Timer
// fills the space below the header (the entire viewport in focus mode).
function TimerLayout({
  running = false,
  focus = false,
  children,
}: {
  readonly running?: boolean;
  readonly focus?: boolean;
  readonly children: ReactNode;
}): JSX.Element {
  let viewport: "page" | undefined;
  if (running === true) {
    viewport = "page";
  }
  return (
    <div
      className={mergeClasses(
        "flex min-w-0 flex-col",
        running && "h-timer-page",
      )}
      data-timer-viewport={viewport}
      data-timer-focus={focus}
    >
      {children}
    </div>
  );
}

export { TimerLayout };
