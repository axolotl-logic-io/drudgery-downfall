import type { JSX } from "react";
import { inboxItems } from "@/rules/features/inbox/inbox.ts";
import type { Home } from "@/server/features/home/home-reads.ts";
import { PageWorkspace } from "@/web/base/page-workspace.tsx";
import { AddButtons } from "@/web/features/home/add-buttons.tsx";
import { Condition, type ConditionProps } from "@/web/features/home/condition.tsx";
import { Suggestions } from "@/web/features/home/suggestions.tsx";
import { InboxItems } from "@/web/features/inbox/inbox-items.tsx";

/** How the user is doing, and then what they can do today. */
function HomePage({
  activity,
  fight,
  home,
}: ConditionProps & { readonly home: Home }): JSX.Element {
  return (
    <PageWorkspace gap={6}>
      <Condition activity={activity} fight={fight} />
      <AddButtons active={home.moveGoals.length} />
      <InboxItems items={inboxItems(home)}>
        <Suggestions moveGoals={home.moveGoals} />
      </InboxItems>
    </PageWorkspace>
  );
}

export { HomePage };
