import type { ComponentPropsWithRef, JSX } from "react";
import { FRAME_CLASSES } from "@/shared/presentation/ui/frame-classes.ts";
import { FrameCorners } from "@/shared/presentation/ui/frame-corners.tsx";

type PanelProps =
  | (ComponentPropsWithRef<"div"> & {
      readonly as?: "div";
      readonly emphasis?: "feature";
    })
  | (ComponentPropsWithRef<"section"> & {
      readonly as: "section";
      readonly emphasis?: "feature";
    });

function panelClassName(
  emphasis: "feature" | undefined,
  className: string,
): string {
  let corners = "frame-corners-panel";
  if (emphasis === "feature") {
    corners = "frame-corners-feature";
  }
  return `in-[:is([data-surface],[data-page-workspace],li)]:flat-frame relative flush-panel:rounded-none rounded-(--frame-radius) flush-panel:border-0 bg-(--content-surface) flush-panel:bg-transparent flush-panel:p-0 p-5 flush-panel:shadow-none sm:flush-panel:p-0 sm:p-6 ${FRAME_CLASSES} ${corners} ${className}`;
}

// A framed surface for content that needs its own panel on the page.
function Panel(props: PanelProps): JSX.Element {
  if (props.as === "section") {
    const {
      as: _as,
      emphasis,
      className = "",
      children,
      ...attributes
    } = props;
    return (
      <section
        {...attributes}
        className={panelClassName(emphasis, className)}
        data-surface="panel"
        data-frame={emphasis}
      >
        <FrameCorners />
        {children}
      </section>
    );
  }
  const { as: _as, emphasis, className = "", children, ...attributes } = props;
  return (
    <div
      {...attributes}
      className={panelClassName(emphasis, className)}
      data-surface="panel"
      data-frame={emphasis}
    >
      <FrameCorners />
      {children}
    </div>
  );
}

export { Panel };
