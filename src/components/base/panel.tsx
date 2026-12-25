import type { ComponentPropsWithRef, ElementType, JSX, ReactNode } from "react";
import { FRAME_CLASSES } from "@/components/base/frame-classes.ts";
import { FrameCorners } from "@/components/base/frame-corners.tsx";
import { mergeClasses } from "@/components/base/merge-classes.ts";

interface PanelLook {
  readonly variant?: "feature";
}

function Panel<Name extends "div" | "section" = "div">(
  props: ComponentPropsWithRef<Name> & PanelLook & { readonly as?: Name },
): JSX.Element;
function Panel({
  as: Tag = "div",
  variant,
  className,
  children,
  ...props
}: PanelLook & {
  readonly as?: ElementType;
  readonly className?: string;
  readonly children?: ReactNode;
}): JSX.Element {
  let corners = "frame-corners-panel";
  if (variant === "feature") {
    corners = "frame-corners-feature";
  }
  return (
    <Tag
      {...props}
      className={mergeClasses(
        "relative",
        FRAME_CLASSES,
        corners,
        "rounded-box bg-content-surface p-5 sm:p-6",
        className,
      )}
      data-surface="panel"
    >
      <FrameCorners />
      {children}
    </Tag>
  );
}

export { Panel };
