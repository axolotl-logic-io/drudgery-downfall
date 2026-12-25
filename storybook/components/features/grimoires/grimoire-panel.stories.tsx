import type { ComponentType, JSX } from "react";
import preview from "#.storybook/preview.tsx";
import { ADDRESS, PANEL_ESSAY } from "#storybook/shared/essays.ts";
import { stopClock, WORKING } from "#storybook/shared/timer.ts";
import { withTimer } from "#storybook/shared/with-timer.tsx";
import { GrimoirePanel } from "@/components/features/grimoires/grimoire-panel.tsx";

// The panel beside a grimoire. With an essay, it shows the essay's tabs and
// the time left in the running timer. Without one, it shows the timer alone.
const meta = preview.meta({
  component: GrimoirePanel,
  beforeEach: stopClock,
  decorators: [
    (Story: ComponentType): JSX.Element => (
      <div className="max-w-sm min-w-0">
        <Story />
      </div>
    ),
  ],
  args: {
    grimoireId: ADDRESS.grimoireId,
  },
});

export const TimerOnly = meta.story({
  decorators: [withTimer()],
});

export const TimerRunning = meta.story({
  decorators: [withTimer(WORKING)],
});

export const WithEssay = meta.story({
  decorators: [withTimer()],
  args: { essay: PANEL_ESSAY },
});

export const WithEssayAndTimer = meta.story({
  decorators: [withTimer(WORKING)],
  args: { essay: PANEL_ESSAY },
});
