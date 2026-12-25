import type { JSX, ReactNode } from "react";

function PageFrame({
  children,
}: {
  readonly children: ReactNode;
}): JSX.Element {
  return (
    <div className="mx-auto flex w-full max-w-(--page-column-width) flex-1 flex-col gap-6 px-4 pt-(--page-frame-top) pb-(--page-frame-bottom) sm:px-(--page-column-wide-gutter) lg:site-timer-panel-open:pe-timer-docked-gutter lg:motion-safe:site-timer-panel-slides:transition-panel-gutter">
      {children}
    </div>
  );
}

export { PageFrame };
