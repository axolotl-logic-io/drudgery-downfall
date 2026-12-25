import type { ComponentType, JSX } from "react";
import preview from "#.storybook/preview.tsx";
import { ADDRESS, DRAFT_VIEW } from "#storybook/shared/essays.ts";
import { stopClock, WORKING } from "#storybook/shared/timer.ts";
import { withTimer } from "#storybook/shared/with-timer.tsx";
import { GrimoirePanel } from "@/components/features/grimoires/grimoire-panel.tsx";
import type { EssayAddress } from "@/domain/features/essays/essay-address.ts";
import type { EssayNote } from "@/domain/features/essays/essay-note.ts";
import type { EssayToolsView } from "@/domain/features/essays/essay-words.ts";

const NOTES: readonly EssayNote[] = [
  {
    id: "note-1",
    text: "Check the herbarium accession numbers before revising the second section.",
    createdAt: new Date("2026-12-18T16:30:00.000Z"),
  },
];

const ESSAY: {
  readonly address: EssayAddress;
  readonly view: EssayToolsView;
  readonly notes: readonly EssayNote[];
} = {
  address: ADDRESS,
  view: { ...DRAFT_VIEW, wordGoal: 1000 },
  notes: NOTES,
};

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
  args: { essay: ESSAY },
});

export const WithEssayAndTimer = meta.story({
  decorators: [withTimer(WORKING)],
  args: { essay: ESSAY },
});
