import type { ComponentProps, JSX } from "react";
import { PageWorkspace } from "@/web/base/page-workspace.tsx";
import { GoalReview } from "@/web/features/goals/goal-review.tsx";

function GoalReviewPage(props: ComponentProps<typeof GoalReview>): JSX.Element {
  return (
    <PageWorkspace inset="padded">
      <GoalReview {...props} />
    </PageWorkspace>
  );
}

export { GoalReviewPage };
