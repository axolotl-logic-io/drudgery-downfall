import type { JSX, ReactNode } from "react";
import { sendFeedbackAction } from "@/actions/features/feedback/feedback-action.ts";
import {
  listQuickAddGoalsAction,
  saveQuickAddAction,
} from "@/actions/features/quick-add/quick-add-actions.ts";
import type { GoalId } from "@/domain/shared/ids.ts";
import { currentUser } from "@/server/features/accounts/current-user.ts";
import { readActivityNow } from "@/server/features/health/health-reads.ts";
import { FeedbackDialog } from "@/web/features/feedback/feedback-dialog.tsx";
import { ReportGains } from "@/web/features/health/gain-feedback.tsx";
import { QuickAdd } from "@/web/features/quick-add/quick-add.tsx";
import { PageHeader, SiteLinks } from "@/web/features/site/page-header.tsx";
import { SitePanel } from "@/web/features/site/site-panel.tsx";

async function SiteHeader({
  trail,
  showTimerPanel = true,
  goalId,
  timerFocus = false,
}: {
  readonly trail?: ReactNode;
  readonly showTimerPanel?: boolean;
  readonly goalId?: GoalId | undefined;
  readonly timerFocus?: boolean;
} = {}): Promise<JSX.Element> {
  const user = await currentUser();
  let links = <SiteLinks signedIn={false} />;
  let feedback = <ReportGains />;
  let gold: number | undefined;
  if (user !== undefined) {
    const activity = await readActivityNow(user.id);
    ({ gold } = activity);
    links = (
      <SiteLinks
        signedIn={true}
        quickAdd={<QuickAdd loadAction={listQuickAddGoalsAction} saveAction={saveQuickAddAction} />}
      />
    );
    feedback = <ReportGains snapshot={{ user: user.id, ...activity.feedback }} />;
  }
  return (
    <>
      <PageHeader
        panel={
          <SitePanel links={links} feedback={<FeedbackDialog sendAction={sendFeedbackAction} />} />
        }
        trail={trail}
        gold={gold}
        showTimerPanel={showTimerPanel}
        goalId={goalId}
        timerFocus={timerFocus}
      />
      {feedback}
    </>
  );
}

export { SiteHeader };
