import type { JSX, ReactNode } from "react";
import {
  listQuickAddGrimoires,
  saveQuickAdd,
} from "@/actions/passages/quick-add-actions.ts";
import { ReportExperienceTotal } from "@/client/features/experience/experience-feedback.tsx";
import { QuickAdd } from "@/client/features/quick-add/quick-add.tsx";
import {
  AccountLinks,
  PageHeader,
  VisitorLinks,
} from "@/client/features/site/page-header.tsx";
import { SitePanel } from "@/client/features/site/site-panel.tsx";
import { currentUser } from "@/server/auth/current-user.ts";
import { readActivityHeader } from "@/server/reads/activities/activity-reads.ts";
import { readFeedbackTotals } from "@/server/reads/experience/experience-reads.ts";
import { TrailBand } from "@/server/views/site/trail-band.tsx";
import type { Breadcrumb } from "@/shared/presentation/breadcrumb.ts";

interface HeaderAccount {
  readonly links: JSX.Element;
  readonly feedback: JSX.Element;
  readonly activity?: { readonly name: string; readonly color: 0 | 1 | 2 };
}

async function readHeaderAccount(): Promise<HeaderAccount> {
  const user = await currentUser();
  if (user === undefined) {
    return { links: <VisitorLinks />, feedback: <ReportExperienceTotal /> };
  }
  const [totals, activity] = await Promise.all([
    readFeedbackTotals(user.id),
    readActivityHeader(user.id, user.timeZone),
  ]);
  return {
    ...(activity !== undefined && { activity }),
    links: (
      <AccountLinks
        quickAdd={
          <QuickAdd
            loadAction={listQuickAddGrimoires}
            saveAction={saveQuickAdd}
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

// Attach the page trail and the Site panel for the current session.
async function SignedInHeader({
  breadcrumbs,
  compactTitle = false,
  showTimerPanel = true,
  timerFocus = false,
}: {
  readonly breadcrumbs?: readonly Breadcrumb[];
  readonly compactTitle?: boolean;
  readonly showTimerPanel?: boolean;
  readonly timerFocus?: boolean;
} = {}): Promise<JSX.Element> {
  const { links, feedback, activity } = await readHeaderAccount();
  let trail: ReactNode;
  if (breadcrumbs !== undefined) {
    trail = <TrailBand items={breadcrumbs} compactTitle={compactTitle} />;
  }
  return (
    <>
      <PageHeader
        panel={<SitePanel links={links} />}
        trail={trail}
        showTimerPanel={showTimerPanel}
        timerFocus={timerFocus}
        {...(activity !== undefined && { activity })}
      />
      {feedback}
    </>
  );
}

export { SignedInHeader };
