import type { JSX, ReactNode } from "react";
import { sendFeedbackAction } from "@/actions/features/feedback/feedback-action.ts";
import {
  listQuickAddGrimoiresAction,
  saveQuickAddAction,
} from "@/actions/features/quick-add/quick-add-actions.ts";
import type { GrimoireId } from "@/domain/shared/ids.ts";
import { currentUser } from "@/server/features/accounts/current-user.ts";
import { readActivityNow } from "@/server/features/health/health-reads.ts";
import { ReportExperienceTotal } from "@/web/features/experience/experience-feedback.tsx";
import { FeedbackDialog } from "@/web/features/feedback/feedback-dialog.tsx";
import { QuickAdd } from "@/web/features/quick-add/quick-add.tsx";
import { PageHeader, SiteLinks } from "@/web/features/site/page-header.tsx";
import { SitePanel } from "@/web/features/site/site-panel.tsx";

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
  let gold: number | undefined;
  if (user !== undefined) {
    const activity = await readActivityNow(user.id);
    ({ gold } = activity);
    links = (
      <SiteLinks
        signedIn={true}
        isPrioritizeOn={user.isPrioritizeOn}
        quickAdd={
          <QuickAdd loadAction={listQuickAddGrimoiresAction} saveAction={saveQuickAddAction} />
        }
      />
    );
    feedback = <ReportExperienceTotal snapshot={{ user: user.id, ...activity.feedback }} />;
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
        grimoireId={grimoireId}
        timerFocus={timerFocus}
      />
      {feedback}
    </>
  );
}

export { SiteHeader };
