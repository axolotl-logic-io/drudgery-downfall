import type { JSX, ReactNode } from "react";
import {
  listQuickAddGrimoires,
  saveQuickAdd,
} from "@/actions/passages/quick-add-actions.ts";
import { currentUser } from "@/server/auth/current-user.ts";
import type { Breadcrumb } from "@/shared/presentation/breadcrumb.ts";
import { ReportExperienceTotal } from "@/client/features/experience/experience-feedback.tsx";
import {
  AccountLinks,
  PageHeader,
  VisitorLinks,
} from "@/client/features/site/page-header.tsx";
import { QuickAdd } from "@/client/features/quick-add/quick-add.tsx";
import { SitePanel } from "@/client/features/site/site-panel.tsx";
import { TrailBand } from "@/server/views/site/trail-band.tsx";
import { readFeedbackTotals } from "@/server/writes/experience/experience-store.ts";

interface HeaderAccount {
  readonly links: JSX.Element;
  readonly feedback: JSX.Element;
}

async function readHeaderAccount(): Promise<HeaderAccount> {
  const user = await currentUser();
  if (user === undefined) {
    return { links: <VisitorLinks />, feedback: <ReportExperienceTotal /> };
  }
  const totals = await readFeedbackTotals(user.id);
  return {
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
  const { links, feedback } = await readHeaderAccount();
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
      />
      {feedback}
    </>
  );
}

export { SignedInHeader };
