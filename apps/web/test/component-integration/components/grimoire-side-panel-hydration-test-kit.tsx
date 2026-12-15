// Biome finds no Suspense among react's named exports, so the page reads it
// from the default export.
import React, { type ReactNode, use } from "react";
import type { Breadcrumb } from "@/components/breadcrumb.ts";
import { GrimoireSidePanel } from "@/components/grimoire-side-panel.tsx";
import { HeaderPanel } from "@/components/header-panel-control.tsx";
import { PageHeader } from "@/components/page-header.tsx";
import { TrailBand } from "@/components/trail-band.tsx";

const GRIMOIRE_TITLE = "Travel";
const GRIMOIRE_TRAIL: readonly Breadcrumb[] = [{ label: GRIMOIRE_TITLE }];
const GRIMOIRE_PANEL = "Members";
const GRIMOIRE_OVERVIEW = "Overview";

// Its children, which the browser hydrates only once `until` settles, as
// it does a part of the page whose HTML arrives later.
function HydratedAfter({
  until,
  children,
}: {
  readonly until: Promise<void> | undefined;
  readonly children: ReactNode;
}): ReactNode {
  if (until !== undefined) {
    use(until);
  }
  return children;
}

// A quest page's header and content, each in its own boundary, with the
// quest panel's labels. In the browser, the header hydrates once
// `headerArrives` settles.
function GrimoirePage({
  labels,
  headerArrives,
}: {
  readonly labels: Parameters<typeof GrimoireSidePanel>[0]["labels"];
  readonly headerArrives?: Promise<void>;
}): ReactNode {
  return (
    <HeaderPanel>
      <React.Suspense>
        <HydratedAfter until={headerArrives}>
          <PageHeader trail={<TrailBand items={GRIMOIRE_TRAIL} />} />
        </HydratedAfter>
      </React.Suspense>
      <React.Suspense>
        <main>
          <GrimoireSidePanel labels={labels} panel={<p>{GRIMOIRE_PANEL}</p>}>
            <p>{GRIMOIRE_OVERVIEW}</p>
          </GrimoireSidePanel>
        </main>
      </React.Suspense>
    </HeaderPanel>
  );
}

export { GrimoirePage };
