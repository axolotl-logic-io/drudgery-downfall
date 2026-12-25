import type { JSX } from "react";
import preview from "#.storybook/preview.tsx";
import { PANEL_ESSAY } from "#storybook/shared/essays.ts";
import { THESIS_TRAIL } from "#storybook/shared/trails.ts";
import { withTimer } from "#storybook/shared/with-timer.tsx";
import { EssayPanel } from "@/components/features/essays/essay-panel.tsx";
import { HeaderPanelProvider } from "@/components/features/site/header-panel-control.tsx";
import {
  PageHeader,
  SiteLinks,
} from "@/components/features/site/page-header.tsx";
import { SitePanel } from "@/components/features/site/site-panel.tsx";
import { TrailBand } from "@/components/features/site/trail-band.tsx";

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
        trail={
          <TrailBand
            items={[...THESIS_TRAIL, { label: "Botanical Sources" }]}
          />
        }
        showTimerPanel={false}
      />
      <EssayPanel {...PANEL_ESSAY}>
        <div className="rounded-box border border-line bg-field p-6">
          <p className="text-sm text-muted">The essay sits below the header.</p>
        </div>
      </EssayPanel>
    </HeaderPanelProvider>
  ),
});
