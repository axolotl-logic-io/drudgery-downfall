import type { ComponentPropsWithRef, JSX } from "react";
import { twMerge } from "tailwind-merge";

const CARD_STYLE = "border border-line/50 bg-(--card-paper) p-3.5";
const CARD_CORNERS = { standard: "rounded-box", soft: "rounded-library-card" };

type CardProps = { readonly corners?: keyof typeof CARD_CORNERS } & (
  | (ComponentPropsWithRef<"section"> & { readonly as?: "section" })
  | (ComponentPropsWithRef<"div"> & { readonly as: "div" })
);

// A bordered surface for a section or a group within one.
function Card(props: CardProps): JSX.Element {
  if (props.as === "div") {
    const {
      as: _as,
      className = "",
      corners = "standard",
      ...attributes
    } = props;
    return (
      <div
        {...attributes}
        className={twMerge(CARD_STYLE, CARD_CORNERS[corners], className)}
      />
    );
  }
  const {
    as: _as,
    className = "",
    corners = "standard",
    ...attributes
  } = props;
  return (
    <section
      {...attributes}
      className={twMerge(CARD_STYLE, CARD_CORNERS[corners], className)}
    />
  );
}

export { Card };
