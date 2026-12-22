import type { JSX, ReactNode } from "react";

// The reading column reserves space before a page's data arrives. The
// Timer uses the vertical insets to fit its dial in the visible space.
function PageFrame({
  children,
  underHeader = false,
}: {
  readonly children: ReactNode;
  readonly underHeader?: boolean;
}): JSX.Element {
  return (
    <div
      className="mx-auto flex w-full max-w-(--page-column-width) flex-1 flex-col gap-8 px-4 pt-(--page-frame-top) pb-(--page-frame-bottom) sm:px-(--page-column-wide-gutter) lg:site-timer-panel-open:pe-timer-docked-gutter lg:motion-safe:site-timer-panel-slides:transition-panel-gutter"
      data-under-header={underHeader}
    >
      {children}
    </div>
  );
}

export { PageFrame };
