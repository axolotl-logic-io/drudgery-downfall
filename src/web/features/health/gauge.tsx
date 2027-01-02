import type { JSX, ReactNode } from "react";

/** A shape that empties as a number drops, with the number under it. */
function Gauge({
  shape,
  label,
  amount,
  total,
}: {
  /** The meter, which fills the box that it gets here. */
  readonly shape: ReactNode;
  readonly label: ReactNode;
  /** The value and the maximum, as text. */
  readonly amount: string;
  readonly total: string;
}): JSX.Element {
  return (
    <div className="grid min-w-0 flex-1 basis-32 grid-cols-row-leading items-center gap-x-3 @home-columns:flex @home-columns:basis-0 @home-columns:flex-col @home-columns:gap-1.5 @home-columns:text-center">
      <div className="row-span-2 h-12 w-13 shrink-0 @home-columns:h-24 @home-columns:w-26">
        {shape}
      </div>
      <span className="min-w-0 self-end font-heading text-goal-title wrap-anywhere @home-columns:self-auto">
        {label}
      </span>
      <span className="self-start text-sm whitespace-nowrap tabular-nums @home-columns:self-auto">
        <strong className="text-health">{amount}</strong>{" "}
        <span className="text-muted">{total}</span>
      </span>
    </div>
  );
}

export { Gauge };
