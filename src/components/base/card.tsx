import type { ComponentPropsWithRef, ElementType, JSX } from "react";
import { mergeClasses } from "@/components/base/merge-classes.ts";

const CARD_STYLE =
  "rounded-box border border-line-soft bg-card-paper shadow-control in-data-[tile-selected=true]:border-primary";

const TONES = {
  plain: "",
  health: "border-health",
  muted: "bg-muted-surface text-muted",
  target: "border-primary ring-2 ring-primary",
};

interface CardLook {
  readonly tone?: keyof typeof TONES | undefined;
}

function Card<Name extends "section" | "div" = "section">(
  props: ComponentPropsWithRef<Name> & CardLook & { readonly as?: Name },
): JSX.Element;
function Card({
  as: Tag = "section",
  tone = "plain",
  className,
  ...props
}: CardLook & {
  readonly as?: ElementType;
  readonly className?: string;
}): JSX.Element {
  return (
    <Tag
      {...props}
      className={mergeClasses(CARD_STYLE, TONES[tone], className)}
    />
  );
}

function CardHeader({
  className,
  ...props
}: ComponentPropsWithRef<"div">): JSX.Element {
  return (
    <div
      {...props}
      className={mergeClasses(
        "flex items-center gap-x-1 border-line-soft border-b px-1.5 py-1",
        className,
      )}
    />
  );
}

function CardBody({
  className,
  ...props
}: ComponentPropsWithRef<"div">): JSX.Element {
  return <div {...props} className={mergeClasses("min-w-0 p-3", className)} />;
}

export { Card, CardBody, CardHeader };
