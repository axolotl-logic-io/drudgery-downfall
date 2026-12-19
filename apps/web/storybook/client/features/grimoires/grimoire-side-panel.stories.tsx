import type { ComponentType, JSX } from "react";
import { fn } from "storybook/test";
import { GrimoirePanelTabs } from "@/client/features/grimoires/grimoire-panel-tabs.tsx";
import { GrimoireSidePanel } from "@/client/features/grimoires/grimoire-side-panel.tsx";
import { TimerContext } from "@/client/features/timer/account-timer-context.ts";
import { PanelTimer } from "@/client/features/timer/panel-timer.tsx";
import { GRIMOIRE_ID, USER_ID } from "@/shared/domain/ids.ts";
import type { TimerSchedule } from "@/shared/domain/timer/schedule.ts";
import preview from "../../../../.storybook/preview.tsx";

const GRIMOIRE = GRIMOIRE_ID.parse("00000000-0000-4000-8000-000000000591");
const ACCOUNT = USER_ID.parse("00000000-0000-4000-8000-000000000592");
const startTimer = fn((schedule: TimerSchedule) => Promise.resolve(schedule));

const meta = preview.meta({
  title: "Features/Grimoires/Grimoire Side Panel",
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
        }}
      >
        <div className="min-h-80">
          <Story />
        </div>
      </TimerContext>
    ),
  ],
  args: {
    labels: {
      label: "Grimoire panel",
      expand: "Open grimoire panel",
      collapse: "Close grimoire panel",
    },
    children: (
      <div className="rounded-box border border-line bg-field p-6">
        <h2 className="font-heading font-semibold text-lg">
          Grimoire workspace
        </h2>
        <p className="mt-2 text-muted text-sm">
          Use the side panel trigger to open the grimoire sidebar with Essay,
          Notes, and Timer tabs.
        </p>
      </div>
    ),
  },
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
          timer: <PanelTimer questId={GRIMOIRE} />,
        }}
      />
    ),
  },
});

export const TimerOnly = meta.story({
  args: {
    panel: <PanelTimer questId={GRIMOIRE} />,
  },
});
