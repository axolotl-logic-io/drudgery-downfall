import type { JSX } from "react";

/** A heart that fills its box, as an outline around a faint or a solid color. */
function HeartShape({ variant }: { readonly variant: "faint" | "solid" }): JSX.Element {
  return (
    <svg
      aria-hidden="true"
      className="block size-full fill-current stroke-current"
      focusable="false"
      viewBox="2 3 12 11"
    >
      <path
        d="M8 13.5S2.5 10.2 2.5 6.4A2.9 2.9 0 0 1 8 5a2.9 2.9 0 0 1 5.5 1.4C13.5 10.2 8 13.5 8 13.5z"
        fillOpacity={variant === "faint" ? 0.14 : 1}
        strokeLinejoin="round"
        strokeWidth="0.35"
      />
    </svg>
  );
}

export { HeartShape };
