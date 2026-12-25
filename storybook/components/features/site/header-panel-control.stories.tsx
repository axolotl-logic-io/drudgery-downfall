import type { JSX } from "react";
import preview from "#.storybook/preview.tsx";
import { TASKS, THESIS_ID } from "#storybook/shared/passages.ts";
import { THESIS_TRAIL } from "#storybook/shared/trails.ts";
import { withTimer } from "#storybook/shared/with-timer.tsx";
import { GrimoirePanel } from "@/components/features/grimoires/grimoire-panel.tsx";
import { GrimoireSidePanel } from "@/components/features/grimoires/grimoire-side-panel.tsx";
import { HeaderPanelProvider } from "@/components/features/site/header-panel-control.tsx";
import {
  PageHeader,
  SiteLinks,
} from "@/components/features/site/page-header.tsx";
import { SitePanel } from "@/components/features/site/site-panel.tsx";
import { TrailBand } from "@/components/features/site/trail-band.tsx";
import { GRIMOIRE_OVERVIEW_COPY } from "@/copy/features/grimoires/grimoire-overview.ts";

// The site header's panel host. HeaderPanelProvider gives a portal target to the
// header's HeaderPanelControl, and a GrimoireSidePanel portals its trigger
// into that target.
const meta = preview.meta({
  component: HeaderPanelProvider,
  parameters: {
    layout: "fullscreen",
  },
  args: {
    children: null,
  },
  decorators: [withTimer()],
});

export const WithSidePanel = meta.story({
  render: (): JSX.Element => (
    <HeaderPanelProvider>
      <PageHeader
        panel={<SitePanel links={<SiteLinks signedIn={true} />} />}
        trail={<TrailBand items={[...THESIS_TRAIL, { label: TASKS.name }]} />}
        showTimerPanel={false}
      />
      <GrimoireSidePanel
        labels={GRIMOIRE_OVERVIEW_COPY.panel}
        panel={<GrimoirePanel grimoireId={THESIS_ID} />}
      >
        <div className="rounded-box border border-line bg-field p-6">
          <p className="text-sm text-muted">
            The grimoire workspace sits below the header.
          </p>
        </div>
      </GrimoireSidePanel>
    </HeaderPanelProvider>
  ),
});
