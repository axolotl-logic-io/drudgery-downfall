import type { JSX, ReactNode } from "react";
import { sendFeedbackAction } from "@/actions/features/feedback/feedback-action.ts";
import {
  listQuickAddGoalsAction,
  saveQuickAddAction,
} from "@/actions/features/quick-add/quick-add-actions.ts";
import type { GoalId } from "@/domain/shared/ids.ts";
import { currentUser } from "@/server/features/accounts/current-user.ts";
import { readFeedbackTotals } from "@/server/features/experience/experience-reads.ts";
import { ReportExperienceTotal } from "@/web/features/experience/experience-feedback.tsx";
import { FeedbackDialog } from "@/web/features/feedback/feedback-dialog.tsx";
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
  let feedback = <ReportExperienceTotal />;
  if (user !== undefined) {
    const totals = await readFeedbackTotals(user.id);
    links = (
      <SiteLinks
        signedIn={true}
        isPrioritizeOn={user.isPrioritizeOn}
        quickAdd={<QuickAdd loadAction={listQuickAddGoalsAction} saveAction={saveQuickAddAction} />}
      />
    );
    feedback = <ReportExperienceTotal snapshot={{ user: user.id, ...totals }} />;
  }
  return (
    <>
      <PageHeader
        panel={
          <SitePanel links={links} feedback={<FeedbackDialog sendAction={sendFeedbackAction} />} />
        }
        trail={trail}
        showTimerPanel={showTimerPanel}
        goalId={goalId}
        timerFocus={timerFocus}
      />
      {feedback}
    </>
  );
}

export { SiteHeader };
