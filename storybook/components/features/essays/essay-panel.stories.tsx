import type { ComponentType, JSX } from "react";
import preview from "#.storybook/preview.tsx";
import { PANEL_ESSAY } from "#storybook/shared/essays.ts";
import { playOpen } from "#storybook/shared/play-open.ts";
import { stopClock, WORKING } from "#storybook/shared/timer.ts";
import { withTimer } from "#storybook/shared/with-timer.tsx";
import { EssayPanel } from "@/components/features/essays/essay-panel.tsx";
import { ESSAY_PANEL_COPY } from "@/copy/features/essays/essay-panel.ts";

const meta = preview.meta({
  component: EssayPanel,
  beforeEach: stopClock,
  parameters: {
    layout: "padded",
  },
  decorators: [
    (Story: ComponentType): JSX.Element => (
      <div className="min-h-80">
        <Story />
      </div>
    ),
  ],
  args: {
    ...PANEL_ESSAY,
    children: (
      <div className="rounded-box border border-line bg-field p-6">
        <p className="text-sm text-muted">
          The Essay panel opens beside the essay.
        </p>
      </div>
    ),
  },
  play: playOpen("complementary", ESSAY_PANEL_COPY.open),
});

export const WithoutTimer = meta.story({
  decorators: [withTimer()],
});

export const WithTimer = meta.story({
  decorators: [withTimer(WORKING)],
});
