import type { JSX } from "react";
import type { InboxItem } from "@/domain/features/inbox/inbox-item.ts";
import { goalPath } from "@/shared/features/goals/goal-path.ts";
import { TextLink } from "@/web/base/typography.tsx";

function GoalLink({ goal }: Pick<InboxItem, "goal">): JSX.Element {
  return (
    <TextLink
      href={goalPath(goal.id)}
      quiet={true}
      className="pointer-events-auto inline-flex min-h-6 min-w-0 items-center wrap-anywhere"
    >
      {goal.name}
    </TextLink>
  );
}

export { GoalLink };
