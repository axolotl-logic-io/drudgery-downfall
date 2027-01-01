import type { ComponentType, JSX, ReactNode } from "react";
import type { Breadcrumb } from "@/web/features/site/breadcrumb.ts";
import { PageHeader, SiteLinks } from "@/web/features/site/page-header.tsx";
import { PageShell } from "@/web/features/site/page-shell.tsx";
import { SitePanel } from "@/web/features/site/site-panel.tsx";
import { TrailBand } from "@/web/features/site/trail-band.tsx";

type Decorator = (Story: ComponentType) => JSX.Element;

const GOLD = 185;

function pageWith(header: ReactNode): Decorator {
  return (Story: ComponentType): JSX.Element => (
    <div className="flex min-h-screen flex-col">
      <PageShell header={header}>
        <Story />
      </PageShell>
    </div>
  );
}

function signedInPage(
  trail: ReactNode,
  {
    gold = GOLD,
    panel = <SitePanel links={<SiteLinks signedIn={true} />} />,
    showTimerPanel = true,
  }: { gold?: number; panel?: ReactNode; showTimerPanel?: boolean } = {},
): Decorator {
  return pageWith(
    <PageHeader gold={gold} panel={panel} showTimerPanel={showTimerPanel} trail={trail} />,
  );
}

/** Shows a story as a whole page of the site, for someone signed in. */
function sitePage(...trail: readonly Breadcrumb[]): Decorator {
  return signedInPage(<TrailBand items={trail} />);
}

/** An essay's page, which has the essay's panel where other pages have the timer's. */
function essaySitePage(...trail: readonly Breadcrumb[]): Decorator {
  return signedInPage(<TrailBand items={trail} />, { showTimerPanel: false });
}

/** Shows a story as a whole page of the site, for someone signed out. */
function signedOutPage(...trail: readonly Breadcrumb[]): Decorator {
  return pageWith(
    <PageHeader
      panel={<SitePanel links={<SiteLinks signedIn={false} />} />}
      trail={<TrailBand items={trail} />}
    />,
  );
}

/** Shows a story as the header of a whole page of the site. */
function headerAbove(page: ReactNode): Decorator {
  return (Story: ComponentType): JSX.Element => (
    <div className="flex min-h-screen flex-col">
      <PageShell header={<Story />}>{page}</PageShell>
    </div>
  );
}

/** A page without the site's header. */
const barePage: Decorator = pageWith(null);

export { barePage, essaySitePage, headerAbove, signedInPage, signedOutPage, sitePage };
