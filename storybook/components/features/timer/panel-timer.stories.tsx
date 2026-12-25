import type { ComponentType, JSX } from "react";
import preview from "#.storybook/preview.tsx";
import { stopClock, WORKING } from "#storybook/shared/timer.ts";
import { withTimer } from "#storybook/shared/with-timer.tsx";
import { PanelTimer } from "@/components/features/timer/panel-timer.tsx";
import { GRIMOIRE_ID } from "@/domain/shared/ids.ts";

const GRIMOIRE = GRIMOIRE_ID.parse("00000000-0000-4000-8000-000000000812");

const meta = preview.meta({
  component: PanelTimer,
  parameters: {
    layout: "centered",
  },
  args: {
    grimoireId: GRIMOIRE,
  },
  beforeEach: stopClock,
  decorators: [
    (Story: ComponentType): JSX.Element => (
      <div className="w-80 rounded-box border border-line bg-field p-4 side-panel-sidebar">
        <Story />
      </div>
    ),
  ],
});

export const Running = meta.story({ decorators: [withTimer(WORKING)] });

export const Idle = meta.story({ decorators: [withTimer()] });
