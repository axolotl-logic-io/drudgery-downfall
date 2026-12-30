import type { JSX } from "react";
import type { WeekdayShare } from "@/domain/features/streaks/consistency.ts";
import { mergeClasses } from "@/web/base/merge-classes.ts";

const NEVER = "border-share-2 bg-field";
const NOT_YET = "border-line border-dashed";
const SHADES = [
  "border-share-1 bg-share-1",
  "border-share-2 bg-share-2",
  "border-share-3 bg-share-3",
  "border-share-4 bg-share-4",
  "border-primary bg-primary",
] as const;

const EXAMPLES: readonly WeekdayShare[] = Array.from(
  { length: SHADES.length + 1 },
  (_, done) => ({ done, of: SHADES.length }),
);

function shadeOf({ done, of }: WeekdayShare): string {
  if (of === 0) {
    return NOT_YET;
  }
  if (done === 0) {
    return NEVER;
  }
  const step = Math.ceil((done / of) * SHADES.length);
  return SHADES[Math.min(step, SHADES.length) - 1] ?? NEVER;
}

function ShareCircle({
  share,
  label,
}: {
  readonly share: WeekdayShare;
  readonly label: string;
}): JSX.Element {
  return (
    <span
      aria-label={label}
      className={mergeClasses(
        "aspect-square w-full max-w-6.5 rounded-full border",
        shadeOf(share),
      )}
      role="img"
    />
  );
}

function ShareKey(): JSX.Element {
  return (
    <span aria-hidden="true" className="flex gap-1">
      {EXAMPLES.map((share) => (
        <span
          className={mergeClasses(
            "size-3.5 rounded-full border",
            shadeOf(share),
          )}
          key={share.done}
        />
      ))}
    </span>
  );
}

export { ShareCircle, ShareKey };
