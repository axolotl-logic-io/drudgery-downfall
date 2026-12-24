import type { JSX } from "react";
import { mergeClasses } from "@/components/base/merge-classes.ts";
import { ORNAMENT_MASK } from "@/components/base/ornament-classes.ts";

const ORNAMENT_MASKS = {
  emblem:
    "size-(--orn-emblem-size) before:mask-(--orn-emblem) after:mask-(--orn-emblem-accent)",
  divider:
    "h-ornament-divider w-(--orn-divider-width) before:mask-(--orn-divider) after:mask-(--orn-divider-accent)",
};

// The corner is drawn for the top left, and flipped for the others.
const CORNERS = {
  "top-left": "start-0 top-0",
  "top-right": "end-0 top-0 -scale-x-100",
  "bottom-left": "start-0 bottom-0 -scale-y-100",
  "bottom-right": "end-0 bottom-0 -scale-100",
};

function Ornament({
  kind,
}: {
  readonly kind: keyof typeof ORNAMENT_MASKS;
}): JSX.Element {
  return (
    <span
      aria-hidden="true"
      className={mergeClasses(
        "relative hidden shrink-0 before:inset-0 after:inset-0 supports-[mask:none]:inline-block",
        ORNAMENT_MASK,
        ORNAMENT_MASKS[kind],
      )}
      data-ornament={kind}
    />
  );
}

function CornerOrnament({
  corner,
}: {
  readonly corner: keyof typeof CORNERS;
}): JSX.Element {
  return (
    <span
      className={mergeClasses(
        "absolute size-(--frame-corner) before:inset-0 after:inset-0",
        ORNAMENT_MASK,
        "before:mask-(--orn-corner) after:mask-(--orn-corner-accent)",
        CORNERS[corner],
      )}
    />
  );
}

export { CornerOrnament, Ornament };
