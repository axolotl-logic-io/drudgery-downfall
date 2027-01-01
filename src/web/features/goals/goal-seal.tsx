import type { JSX } from "react";
import { Seal } from "@/web/features/goals/seal.tsx";
import { nameInitial } from "@/web/shared/features/goals/name-initial.ts";

function GoalSeal({ goal }: { readonly goal: { readonly name: string } }): JSX.Element {
  return (
    <Seal compact={true} tone="outline">
      <span className="grid size-4.5 place-items-center rounded-full border border-line font-heading">
        {nameInitial(goal.name)}
      </span>
    </Seal>
  );
}

export { GoalSeal };
