import type { JSX, ReactNode } from "react";

function Medallion({
  children,
}: {
  readonly children: ReactNode;
}): JSX.Element {
  return (
    <span className="border-medallion block size-13 shrink-0 rounded-full border-line bg-background p-2 text-foreground">
      {children}
    </span>
  );
}

export { Medallion };
