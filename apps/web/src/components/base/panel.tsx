import type { ComponentPropsWithRef, ElementType, JSX, ReactNode } from "react";
import { FRAME_CLASSES } from "@/components/base/frame-classes.ts";
import { FrameCorners } from "@/components/base/frame-corners.tsx";
import { mergeClasses } from "@/components/base/merge-classes.ts";

interface PanelLook {
  readonly emphasis?: "feature";
  readonly flush?: boolean;
  readonly flat?: boolean;
}

function Panel<Name extends "div" | "section" = "div">(
  props: ComponentPropsWithRef<Name> & PanelLook & { readonly as?: Name },
): JSX.Element;
function Panel({
  as: Tag = "div",
  emphasis,
  flush,
  flat,
  className,
  children,
  ...props
}: PanelLook & {
  readonly as?: ElementType;
  readonly className?: string;
  readonly children?: ReactNode;
}): JSX.Element {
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
  return (
    <Tag
      {...props}
      className={mergeClasses(
        "relative",
        FRAME_CLASSES,
        corners,
        surface,
        className,
      )}
      data-surface="panel"
      data-frame={emphasis}
    >
      <FrameCorners />
      {children}
    </Tag>
  );
}

export { Panel };
