import type { ComponentPropsWithRef, JSX } from "react";
import { FRAME_CLASSES } from "@/components/base/frame-classes.ts";
import { FrameCorners } from "@/components/base/frame-corners.tsx";
import { mergeClasses } from "@/components/base/merge-classes.ts";

type PanelProps = {
  readonly emphasis?: "feature";
  readonly flush?: boolean;
  readonly flat?: boolean;
} & (
  | (ComponentPropsWithRef<"div"> & { readonly as?: "div" })
  | (ComponentPropsWithRef<"section"> & { readonly as: "section" })
);

function Panel(props: PanelProps): JSX.Element {
  const { emphasis, flush, flat, className } = props;
  let surface = "rounded-frame bg-content-surface p-5 sm:p-6";
  let corners = "frame-corners-panel";
  if (emphasis === "feature") {
    corners = "frame-corners-feature";
  }
  if (flush === true) {
    surface = "rounded-none border-0 bg-transparent p-0 shadow-none";
  }
  if (flat === true) {
    corners = "[--frame-corner:0px]";
  }
  const appearance = {
    className: mergeClasses(
      "relative",
      FRAME_CLASSES,
      corners,
      surface,
      className,
    ),
    "data-surface": "panel",
    "data-frame": emphasis,
  };
  if (props.as === "section") {
    const {
      as: _as,
      emphasis: _emphasis,
      flush: _flush,
      flat: _flat,
      children,
      ...attributes
    } = props;
    return (
      <section {...attributes} {...appearance}>
        <FrameCorners />
        {children}
      </section>
    );
  }
  const {
    as: _as,
    emphasis: _emphasis,
    flush: _flush,
    flat: _flat,
    children,
    ...attributes
  } = props;
  return (
    <div {...attributes} {...appearance}>
      <FrameCorners />
      {children}
    </div>
  );
}

export { Panel };
