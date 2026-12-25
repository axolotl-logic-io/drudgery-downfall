import type { JSX, ReactNode } from "react";
import { mergeClasses } from "@/components/base/merge-classes.ts";

const CHANGE_TONE: Readonly<Record<ChangeKind, string>> = {
  damage: "text-health",
  experience: "text-experience",
};

function HealthChange({
  children,
  kind,
}: {
  readonly children: ReactNode;
  readonly kind: ChangeKind;
}): JSX.Element {
  return (
    <li
      className={mergeClasses(
        "font-bold whitespace-nowrap tabular-nums",
        CHANGE_TONE[kind],
      )}
      data-kind={kind}
    >
      {children}
    </li>
  );
}

type ChangeKind = "damage" | "experience";

export { HealthChange };
