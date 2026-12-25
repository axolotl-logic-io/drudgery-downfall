import type { JSX } from "react";
import { CornerOrnament } from "@/components/base/ornament.tsx";

function FrameCorners(): JSX.Element {
  return (
    <span
      aria-hidden="true"
      className="pointer-events-none absolute inset-frame-corner hidden supports-[mask:none]:block"
    >
      <CornerOrnament corner="top-left" />
      <CornerOrnament corner="top-right" />
      <CornerOrnament corner="bottom-left" />
      <CornerOrnament corner="bottom-right" />
    </span>
  );
}

export { FrameCorners };
