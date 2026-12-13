import type { JSX, ReactNode } from "react";
import {
  listQuickAddQuests,
  saveQuickAdd,
} from "@/actions/scrolls/quick-add-actions.ts";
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
import { HeaderTimer } from "@/components/timer/header-timer.tsx";
import { TrailBand } from "@/components/trail-band.tsx";
import { readFeedbackTotals } from "@/experience/experience-store.ts";

interface HeaderAccount {
  readonly links: JSX.Element;
  readonly feedback: JSX.Element;
  readonly timer?: JSX.Element;
}

async function readHeaderAccount(): Promise<HeaderAccount> {
  const user = await currentUser();
  if (user === undefined) {
    return { links: <VisitorLinks />, feedback: <ReportExperienceTotal /> };
  }
  const totals = await readFeedbackTotals(user.id);
  return {
    timer: <HeaderTimer />,
    links: (
      <AccountLinks
        quickAdd={
          <QuickAdd loadAction={listQuickAddQuests} saveAction={saveQuickAdd} />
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
  const { links, feedback, timer } = await readHeaderAccount();
  let trail: ReactNode;
  if (breadcrumbs !== undefined) {
    trail = <TrailBand items={breadcrumbs} compactTitle={compactTitle} />;
  }
  return (
    <>
      <PageHeader
        panel={<SitePanel links={links} />}
        trail={trail}
        timer={timer}
        showTimerPanel={showTimerPanel}
      />
      {feedback}
    </>
  );
}

export { SignedInHeader };
