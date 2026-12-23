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
import { readScheduleHeader } from "@/server/features/schedules/schedule-reads.ts";

interface HeaderAccount {
  readonly links: JSX.Element;
  readonly feedback: JSX.Element;
  readonly schedule?: { readonly name: string; readonly color: 0 | 1 | 2 };
}

async function readHeaderAccount(): Promise<HeaderAccount> {
  const user = await currentUser();
  if (user === undefined) {
    return {
      links: <SiteLinks signedIn={false} />,
      feedback: <ReportExperienceTotal />,
    };
  }
  const [totals, schedule] = await Promise.all([
    readFeedbackTotals(user.id),
    readScheduleHeader(user.id, user.timeZone),
  ]);
  return {
    ...(schedule !== undefined && { schedule }),
    links: (
      <SiteLinks
        signedIn={true}
        quickAdd={
          <QuickAdd
            loadAction={listQuickAddGrimoiresAction}
            saveAction={saveQuickAddAction}
          />
        }
      />
    ),
    feedback: (
      <>
        <ReportExperienceTotal snapshot={{ user: user.id, ...totals }} />
      </>
    ),
  };
}

// Attach the page's trail band, such as a TrailBand, and the Site panel for
// the current session.
async function SignedInHeader({
  trail,
  showTimerPanel = true,
  timerFocus = false,
}: {
  readonly trail?: ReactNode;
  readonly showTimerPanel?: boolean;
  readonly timerFocus?: boolean;
} = {}): Promise<JSX.Element> {
  const { links, feedback, schedule } = await readHeaderAccount();
  return (
    <>
      <PageHeader
        panel={<SitePanel links={links} />}
        trail={trail}
        showTimerPanel={showTimerPanel}
        timerFocus={timerFocus}
        {...(schedule !== undefined && { schedule })}
      />
      {feedback}
    </>
  );
}

export { SignedInHeader };
