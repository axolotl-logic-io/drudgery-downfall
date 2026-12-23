import type { JSX, ReactNode } from "react";
import { mergeClasses } from "@/components/base/merge-classes.ts";

const CHANGE_TONE: Readonly<Record<ChangeKind, string>> = {
  damage: "text-health",
  "at-stake": "text-health",
  healing: "text-heal",
  experience: "text-experience",
  none: "text-muted",
};

function HealthChange({
  as: Tag = "span",
  children,
  kind,
}: {
  readonly as?: "span" | "li";
  readonly children: ReactNode;
  readonly kind: ChangeKind;
}): JSX.Element {
  return (
    <Tag
      className={mergeClasses(
        "font-bold whitespace-nowrap tabular-nums",
        CHANGE_TONE[kind],
      )}
      data-kind={kind}
    >
      {children}
    </Tag>
  );
}

type ChangeKind = "damage" | "healing" | "experience" | "at-stake" | "none";

export { HealthChange };
