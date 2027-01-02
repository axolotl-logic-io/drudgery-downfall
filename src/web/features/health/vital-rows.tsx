import type { JSX, ReactNode } from "react";

function VitalRows({ children }: { readonly children: ReactNode }): JSX.Element {
  return (
    <div className="grid grid-cols-control-row items-center gap-x-3.5 gap-y-2">{children}</div>
  );
}

function VitalLabel({ children }: { readonly children: ReactNode }): JSX.Element {
  return (
    <span className="flex items-center gap-2 font-heading text-goal-title whitespace-nowrap">
      {children}
    </span>
  );
}

function VitalValue({ children }: { readonly children: ReactNode }): JSX.Element {
  return <span className="text-end text-sm whitespace-nowrap tabular-nums">{children}</span>;
}

export { VitalLabel, VitalRows, VitalValue };
