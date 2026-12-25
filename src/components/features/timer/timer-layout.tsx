import type { JSX, ReactNode } from "react";
import { mergeClasses } from "@/components/base/merge-classes.ts";

function TimerLayout({
  running = false,
  focus = false,
  children,
}: {
  readonly running?: boolean;
  readonly focus?: boolean;
  readonly children: ReactNode;
}): JSX.Element {
  const viewport: "page" | undefined = running === true ? "page" : undefined;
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
