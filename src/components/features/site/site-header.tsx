import type { JSX, ReactNode } from "react";
import {
  listQuickAddGrimoiresAction,
  saveQuickAddAction,
} from "@/actions/features/quick-add/quick-add-actions.ts";
import { ReportExperienceTotal } from "@/components/features/experience/experience-feedback.tsx";
import { QuickAdd } from "@/components/features/quick-add/quick-add.tsx";
import {
  PageHeader,
  SiteLinks,
} from "@/components/features/site/page-header.tsx";
import { SitePanel } from "@/components/features/site/site-panel.tsx";
import { currentUser } from "@/server/features/accounts/current-user.ts";
import { readFeedbackTotals } from "@/server/features/experience/experience-reads.ts";

// The site's header for the current session, signed in or not, with the page's
// trail band, such as a TrailBand, and the Site panel.
async function SiteHeader({
  trail,
  showTimerPanel = true,
  timerFocus = false,
}: {
  readonly trail?: ReactNode;
  readonly showTimerPanel?: boolean;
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
        panel={<SitePanel links={links} />}
        trail={trail}
        showTimerPanel={showTimerPanel}
        timerFocus={timerFocus}
      />
      {feedback}
    </>
  );
}

export { SiteHeader };
