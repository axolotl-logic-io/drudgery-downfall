import type { JSX, ReactNode } from "react";

// Setup and invalid links use a reading column. A running Timer fills the
// space below the header (the entire viewport in focus mode).
function TimerPageBody({
  running = false,
  focus = false,
  children,
}: {
  readonly running?: boolean;
  readonly focus?: boolean;
  readonly children: ReactNode;
}): JSX.Element {
  let viewport: "page" | undefined;
  let layout = "";
  if (running === true) {
    viewport = "page";
    layout = "timer-viewport-container h-timer-page";
  }
  return (
    <div
      className={`flex min-w-0 flex-col motion-safe:timer-panel-slides:transition-panel-gutter lg:timer-panel-open:pe-(--timer-dock-inset) ${layout}`}
      data-timer-focus={focus}
      data-timer-viewport={viewport}
    >
      {children}
    </div>
  );
}

export { TimerPageBody };
