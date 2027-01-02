import type { JSX } from "react";
import { MAX_HEALTH } from "@/data/features/health/health.ts";
import { EmptyingShape } from "@/web/features/health/emptying-shape.tsx";
import { HeartShape } from "@/web/features/health/heart-shape.tsx";

/** Someone's health, as a heart that empties. */
function HeartMeter({
  name,
  health,
}: {
  /** What a screen reader calls the meter. */
  readonly name: string;
  readonly health: number;
}): JSX.Element {
  return (
    <EmptyingShape
      emptyShape={<HeartShape variant="faint" />}
      fullShape={<HeartShape variant="solid" />}
      max={MAX_HEALTH}
      name={name}
      value={health}
    />
  );
}

export { HeartMeter };
