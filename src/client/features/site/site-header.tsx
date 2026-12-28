import type { JSX, ReactNode } from "react";
import { sendFeedbackAction } from "@/actions/features/feedback/feedback-action.ts";
import {
  listQuickAddGrimoiresAction,
  saveQuickAddAction,
} from "@/actions/features/quick-add/quick-add-actions.ts";
import { ReportExperienceTotal } from "@/client/features/experience/experience-feedback.tsx";
import { FeedbackDialog } from "@/client/features/feedback/feedback-dialog.tsx";
import { QuickAdd } from "@/client/features/quick-add/quick-add.tsx";
import { PageHeader, SiteLinks } from "@/client/features/site/page-header.tsx";
import { SitePanel } from "@/client/features/site/site-panel.tsx";
import type { GrimoireId } from "@/domain/shared/ids.ts";
import { currentUser } from "@/server/features/accounts/current-user.ts";
import { readFeedbackTotals } from "@/server/features/experience/experience-reads.ts";

async function SiteHeader({
  trail,
  showTimerPanel = true,
  grimoireId,
  timerFocus = false,
}: {
  readonly trail?: ReactNode;
  readonly showTimerPanel?: boolean;
  readonly grimoireId?: GrimoireId | undefined;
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
        quickAdd={
          <QuickAdd
            loadAction={listQuickAddGrimoiresAction}
            saveAction={saveQuickAddAction}
          />
        }
      />
    );
    feedback = (
      <ReportExperienceTotal snapshot={{ user: user.id, ...totals }} />
    );
  }
  return (
    <>
      <PageHeader
        panel={
          <SitePanel
            links={links}
            feedback={<FeedbackDialog sendAction={sendFeedbackAction} />}
          />
        }
        trail={trail}
        showTimerPanel={showTimerPanel}
        grimoireId={grimoireId}
        timerFocus={timerFocus}
      />
      {feedback}
    </>
  );
}

export { SiteHeader };
