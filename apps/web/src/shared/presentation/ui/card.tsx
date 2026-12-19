import type { ComponentPropsWithRef, JSX } from "react";
import { mergeClasses } from "./merge-classes.ts";

const CARD_STYLE =
  "rounded-box border border-line/50 bg-card-paper p-3.5 shadow-control";

type CardProps =
  | (ComponentPropsWithRef<"section"> & { readonly as?: "section" })
  | (ComponentPropsWithRef<"div"> & { readonly as: "div" });

// A bordered surface for a section or a group within one.
function Card(props: CardProps): JSX.Element {
  if (props.as === "div") {
    const { as: _as, className = "", ...attributes } = props;
    return (
      <div {...attributes} className={mergeClasses(CARD_STYLE, className)} />
    );
  }
  const { as: _as, className = "", ...attributes } = props;
  return (
    <section {...attributes} className={mergeClasses(CARD_STYLE, className)} />
  );
}

export { Card };
