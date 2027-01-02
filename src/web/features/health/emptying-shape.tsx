import type { JSX, ReactNode } from "react";

/** How far the drawings stay from the top and the bottom of their box, in percent. */
const DRAWING_MARGIN = 9;

/** How much of the full shape to cut off from the top, in percent. */
function emptyPart(value: number, max: number): number {
  const left = Math.min(Math.max(value / max, 0), 1);
  if (left === 0 || left === 1) {
    return 100 - 100 * left;
  }
  return DRAWING_MARGIN + (100 - 2 * DRAWING_MARGIN) * (1 - left);
}

/** A meter in the form of a shape that fills its box, and empties from the top as a number drops. */
function EmptyingShape({
  name,
  value,
  max,
  emptyShape,
  fullShape,
}: {
  /** What a screen reader calls the meter. */
  readonly name: string;
  readonly value: number;
  readonly max: number;
  readonly emptyShape: ReactNode;
  readonly fullShape: ReactNode;
}): JSX.Element {
  return (
    <div className="relative size-full text-health forced-colors:text-system-ink forced-colors:forced-color-adjust-none">
      <meter aria-label={name} className="sr-only" max={max} min={0} value={value} />
      {emptyShape}
      <div
        className="absolute inset-0"
        style={{ clipPath: `inset(${emptyPart(value, max)}% 0 0)` }}
      >
        {fullShape}
      </div>
    </div>
  );
}

export { EmptyingShape };
