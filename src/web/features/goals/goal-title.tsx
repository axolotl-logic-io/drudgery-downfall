import type { JSX } from "react";
import type { GoalId } from "@/domain/shared/ids.ts";
import { goalPath } from "@/shared/features/goals/goal-path.ts";
import { TextLink } from "@/web/base/typography.tsx";
import { GoalSeal } from "@/web/features/goals/goal-seal.tsx";

/** A goal's seal and name, above the items that belong to it. */
function GoalTitle({
  goal,
}: {
  readonly goal: { readonly id: GoalId; readonly name: string };
}): JSX.Element {
  return (
    <span className="flex min-w-0 items-center gap-2 text-start">
      <GoalSeal goal={goal} />
      <TextLink
        href={goalPath(goal.id)}
        className="inline-flex min-h-6 min-w-6 items-center font-heading text-lg wrap-anywhere"
      >
        {goal.name}
      </TextLink>
    </span>
  );
}

export { GoalTitle };
