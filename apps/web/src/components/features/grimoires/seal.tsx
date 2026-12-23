import type { JSX, ReactNode } from "react";
import { mergeClasses } from "@/components/base/merge-classes.ts";

const TONES = {
  filled: "bg-header-ink text-header-gold",
  outline: "border border-primary text-primary",
  // Stands for something that hasn't happened yet, such as a person who
  // hasn't joined.
  pending: "border border-line border-dashed text-muted",
};

export function Seal({
  compact = false,
  tone = "filled",
  resting = false,
  children,
}: {
  readonly compact?: boolean;
  readonly tone?: keyof typeof TONES;
  readonly resting?: boolean;
  readonly children: ReactNode;
}): JSX.Element {
  let size = "size-8.5 text-seal";
  if (compact === true) {
    size = "size-6 text-sm";
  }
  return (
    <span
      className={mergeClasses(
        "grid shrink-0 place-items-center rounded-full font-initial leading-none",
        size,
        TONES[tone],
        resting && "opacity-60",
      )}
      aria-hidden="true"
    >
      {children}
    </span>
  );
}
