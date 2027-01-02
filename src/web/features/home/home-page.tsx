import type { JSX } from "react";
import { inboxItems } from "@/rules/features/inbox/inbox.ts";
import type { Home } from "@/server/features/home/home-reads.ts";
import { PageWorkspace } from "@/web/base/page-workspace.tsx";
import { Panel } from "@/web/base/panel.tsx";
import { AddButtons } from "@/web/features/home/add-buttons.tsx";
import { Condition, type ConditionProps } from "@/web/features/home/condition.tsx";
import { Suggestions } from "@/web/features/home/suggestions.tsx";
import { InboxItems } from "@/web/features/inbox/inbox-items.tsx";

/** How the user is doing, beside what they can do today. A narrow page has one above the other. */
function HomePage({
  activity,
  fight,
  home,
}: ConditionProps & { readonly home: Home }): JSX.Element {
  return (
    <PageWorkspace>
      <div className="@container">
        <div className="flex flex-col gap-4 @home-columns:flex-row @home-columns:items-start @home-columns:gap-12">
          <Panel className="flex flex-col gap-4 p-4 sm:p-4 @home-columns:w-72 @home-columns:shrink-0 @home-columns:gap-5 @home-columns:px-5 @home-columns:py-6">
            <Condition activity={activity} fight={fight} />
            <AddButtons active={home.moveGoals.length} />
          </Panel>
          <InboxItems items={inboxItems(home)}>
            <Suggestions moveGoals={home.moveGoals} />
          </InboxItems>
        </div>
      </div>
    </PageWorkspace>
  );
}

export { HomePage };
