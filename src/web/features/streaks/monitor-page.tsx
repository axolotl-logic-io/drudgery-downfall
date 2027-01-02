import type { JSX } from "react";
import type { HomeItems } from "@/domain/features/home/home-items.ts";
import { goalsConsistency } from "@/rules/features/streaks/consistency.ts";
import { EmptyText } from "@/web/base/form-message.tsx";
import { PageWorkspace } from "@/web/base/page-workspace.tsx";
import { NoActiveGoals } from "@/web/features/goals/no-active-goals.tsx";
import { ConsistencyMonitor } from "@/web/features/streaks/consistency-monitor.tsx";

/** How often the user works on the items of their active goals. */
function MonitorPage({ items }: { readonly items: HomeItems }): JSX.Element {
  return (
    <PageWorkspace>
      {items.goals.length === 0 ? (
        <EmptyText>
          <NoActiveGoals />
        </EmptyText>
      ) : (
        <ConsistencyMonitor goals={goalsConsistency(items)} />
      )}
    </PageWorkspace>
  );
}

export { MonitorPage };
