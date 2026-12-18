import type { JSX, ReactNode } from "react";
import {
  listQuickAddGrimoires,
  saveQuickAdd,
} from "@/actions/passages/quick-add-actions.ts";
import { readActivityHeader } from "@/activities/activity-store.ts";
import { currentUser } from "@/auth/current-user.ts";
import type { Breadcrumb } from "@/components/breadcrumb.ts";
import { ReportExperienceTotal } from "@/components/experience/experience-feedback.tsx";
import {
  AccountLinks,
  PageHeader,
  VisitorLinks,
} from "@/components/page-header.tsx";
import { QuickAdd } from "@/components/quick-add.tsx";
import { SitePanel } from "@/components/site-panel.tsx";
import { TrailBand } from "@/components/trail-band.tsx";
import { readFeedbackTotals } from "@/experience/experience-store.ts";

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
}: {
  readonly breadcrumbs?: readonly Breadcrumb[];
  readonly compactTitle?: boolean;
  readonly showTimerPanel?: boolean;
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
        {...(activity !== undefined && { activity })}
      />
      {feedback}
    </>
  );
}

export { SignedInHeader };
