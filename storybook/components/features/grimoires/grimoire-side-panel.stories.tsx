import type { ComponentType, JSX } from "react";
import preview from "#.storybook/preview.tsx";
import { ADDRESS, PANEL_ESSAY } from "#storybook/shared/essays.ts";
import { playOpen } from "#storybook/shared/play-open.ts";
import { withTimer } from "#storybook/shared/with-timer.tsx";
import { GrimoirePanel } from "@/components/features/grimoires/grimoire-panel.tsx";
import { GrimoireSidePanel } from "@/components/features/grimoires/grimoire-side-panel.tsx";
import { GRIMOIRE_OVERVIEW_COPY } from "@/copy/features/grimoires/grimoire-overview.ts";

const meta = preview.meta({
  component: GrimoireSidePanel,
  parameters: {
    layout: "padded",
  },
  decorators: [
    withTimer(),
    (Story: ComponentType): JSX.Element => (
      <div className="min-h-80">
        <Story />
      </div>
    ),
  ],
  args: {
    labels: GRIMOIRE_OVERVIEW_COPY.panel,
    children: (
      <div className="rounded-box border border-line bg-field p-6">
        <h2 className="font-heading text-lg font-semibold">
          Grimoire workspace
        </h2>
        <p className="mt-2 text-sm text-muted">
          The side panel opens beside the grimoire's page.
        </p>
      </div>
    ),
  },
  play: playOpen("complementary", GRIMOIRE_OVERVIEW_COPY.panel.expand),
});

export const TabbedPanel = meta.story({
  args: {
    panel: (
      <GrimoirePanel grimoireId={ADDRESS.grimoireId} essay={PANEL_ESSAY} />
    ),
  },
});

export const TimerOnly = meta.story({
  args: {
    panel: <GrimoirePanel grimoireId={ADDRESS.grimoireId} />,
  },
});
