import type { JSX, ReactNode } from "react";

// The reading column reserves space before a page's data arrives. The
// Timer uses the vertical insets to fit its dial in the visible space.
function PageFrame({
  children,
}: {
  readonly children: ReactNode;
}): JSX.Element {
  return <div className="page-frame">{children}</div>;
}

export { PageFrame };
