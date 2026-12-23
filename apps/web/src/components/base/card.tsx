import type { ComponentPropsWithRef, JSX } from "react";
import { mergeClasses } from "@/components/base/merge-classes.ts";

// A card takes the primary border while the user places its tile (see
// tile-placement.tsx).
const CARD_STYLE =
  "rounded-box border border-line/50 bg-card-paper shadow-control in-data-[tile-selected=true]:border-primary";

const TONES = {
  plain: "",
  // Holds something in progress that threatens health, such as a fight.
  health: "border-health",
  // Holds something the user can't reach yet.
  locked: "bg-bestiary-locked text-muted",
  // Takes what the user is dragging over it.
  target: "border-primary ring-2 ring-primary",
};

const BODY_PADDING = {
  roomy: "p-3.5",
  dense: "px-3 py-1",
};

type CardProps = { readonly tone?: keyof typeof TONES | undefined } & (
  | (ComponentPropsWithRef<"section"> & { readonly as?: "section" })
  | (ComponentPropsWithRef<"div"> & { readonly as: "div" })
);

// A bordered surface for a section or a group within one. Its parts bring
// their own padding: a CardHeader, a CardBody, or a picture up to the edge.
function Card(props: CardProps): JSX.Element {
  if (props.as === "div") {
    const { as: _as, tone = "plain", className, ...attributes } = props;
    return (
      <div
        {...attributes}
        className={mergeClasses(CARD_STYLE, TONES[tone], className)}
      />
    );
  }
  const { as: _as, tone = "plain", className, ...attributes } = props;
  return (
    <section
      {...attributes}
      className={mergeClasses(CARD_STYLE, TONES[tone], className)}
    />
  );
}

// The row across the top of a card: its heading and its controls.
function CardHeader({
  className,
  ...props
}: ComponentPropsWithRef<"div">): JSX.Element {
  return (
    <div
      {...props}
      className={mergeClasses(
        "flex items-center gap-x-1 border-line/50 border-b px-1.5 py-1",
        className,
      )}
    />
  );
}

// What a card holds. Rows that bring their own height go in a dense body.
function CardBody({
  padding = "roomy",
  className,
  ...props
}: ComponentPropsWithRef<"div"> & {
  readonly padding?: keyof typeof BODY_PADDING;
}): JSX.Element {
  return (
    <div
      {...props}
      className={mergeClasses("min-w-0", BODY_PADDING[padding], className)}
    />
  );
}

export { Card, CardBody, CardHeader };
