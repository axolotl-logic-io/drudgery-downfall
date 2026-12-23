import type { ComponentProps, JSX } from "react";

// What the arc's dashes are measured against, whatever its radius.
const ARC_LENGTH = 100;

// A ring of progress, for use inside an svg: a track circle, and over it an
// arc that fills clockwise from the top as fraction goes from 0 to 1.
function ProgressArc({
  centre,
  fraction,
  paint,
  radius,
  strokeLinecap,
  strokeWidth,
  trackFill = "none",
  trackStroke,
}: {
  readonly centre: number;
  readonly fraction: number;
  readonly paint: string;
  readonly radius: number;
  readonly strokeLinecap?: ComponentProps<"circle">["strokeLinecap"];
  readonly strokeWidth: number;
  readonly trackFill?: string;
  readonly trackStroke: string;
}): JSX.Element {
  return (
    <>
      <circle
        fill={trackFill}
        stroke={trackStroke}
        cx={centre}
        cy={centre}
        r={radius}
        strokeWidth={strokeWidth}
        pathLength={ARC_LENGTH}
      />
      <circle
        fill="none"
        stroke={paint}
        strokeLinecap={strokeLinecap}
        cx={centre}
        cy={centre}
        r={radius}
        strokeWidth={strokeWidth}
        pathLength={ARC_LENGTH}
        strokeDasharray={ARC_LENGTH}
        strokeDashoffset={ARC_LENGTH * (1 - fraction)}
        transform={`rotate(-90 ${centre} ${centre})`}
      />
    </>
  );
}

export { ProgressArc };
