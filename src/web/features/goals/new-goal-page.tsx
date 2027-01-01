import type { ComponentProps, JSX } from "react";
import { PageWorkspace } from "@/web/base/page-workspace.tsx";
import { NewGoal } from "@/web/features/goals/new-goal.tsx";

function NewGoalPage(props: ComponentProps<typeof NewGoal>): JSX.Element {
  return (
    <PageWorkspace inset="padded">
      <NewGoal {...props} />
    </PageWorkspace>
  );
}

export { NewGoalPage };
