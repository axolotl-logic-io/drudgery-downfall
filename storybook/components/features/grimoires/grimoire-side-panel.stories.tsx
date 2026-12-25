import type { ComponentType, JSX } from "react";
import preview from "#.storybook/preview.tsx";
import { playOpen } from "#storybook/shared/play-open.ts";
import { startTimer, stopTimer } from "#storybook/shared/timer.ts";
import { GrimoirePanelTabs } from "@/components/features/grimoires/grimoire-panel-tabs.tsx";
import { GrimoireSidePanel } from "@/components/features/grimoires/grimoire-side-panel.tsx";
import { PanelTimer } from "@/components/features/timer/panel-timer.tsx";
import { GRIMOIRE_ID, USER_ID } from "@/domain/shared/ids.ts";
import { TimerContext } from "@/hooks/features/timer/use-account-timer.ts";

const GRIMOIRE = GRIMOIRE_ID.parse("00000000-0000-4000-8000-000000000591");
const ACCOUNT = USER_ID.parse("00000000-0000-4000-8000-000000000592");

const LABELS = {
  label: "Grimoire panel",
  expand: "Open grimoire panel",
  collapse: "Close grimoire panel",
};

const meta = preview.meta({
  component: GrimoireSidePanel,
  parameters: {
    layout: "padded",
  },
  decorators: [
    (Story: ComponentType): JSX.Element => (
      <TimerContext
        value={{
          account: ACCOUNT,
          schedule: undefined,
          history: [],
          start: startTimer,
          stop: stopTimer,
        }}
      >
        <div className="min-h-80">
          <Story />
        </div>
      </TimerContext>
    ),
  ],
  args: {
    labels: LABELS,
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
  play: playOpen("complementary", LABELS.expand),
});

export const TabbedPanel = meta.story({
  args: {
    panel: (
      <GrimoirePanelTabs
        pages={{
          essay: (
            <div className="flex flex-col gap-2 text-sm">
              <p className="font-heading font-semibold">Chapter Two Draft</p>
              <p className="text-muted">1,420 words across 3 sections</p>
            </div>
          ),
          notes: (
            <div className="flex flex-col gap-2 text-sm">
              <p className="font-heading font-semibold">Field Notes</p>
              <p className="text-muted">
                Cross-check parish register folio 14r before revising section 2.
              </p>
            </div>
          ),
          timer: <PanelTimer grimoireId={GRIMOIRE} />,
        }}
      />
    ),
  },
});

export const TimerOnly = meta.story({
  args: {
    panel: <PanelTimer grimoireId={GRIMOIRE} />,
  },
});
