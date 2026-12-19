import type { ComponentType, ContextType, JSX } from "react";
import { fn } from "storybook/test";
import { TimerContext } from "@/client/features/timer/account-timer-context.ts";
import { GrimoirePanel } from "@/server/views/grimoires/grimoire-panel.tsx";
import type { EssayAddress } from "@/shared/contracts/essays/essay-address.ts";
import type { EssayNote } from "@/shared/contracts/essays/essay-note.ts";
import type { EssayToolsView } from "@/shared/domain/essays/essay-words.ts";
import { USER_ID } from "@/shared/domain/ids.ts";
import type { TimerSchedule } from "@/shared/domain/timer/schedule.ts";
import preview from "../../../../.storybook/preview.tsx";
import { ADDRESS } from "../../../fixtures/essays.ts";

const MINUTE_MS = 60_000;
const WORK_ELAPSED_MINUTES = 10;
const ACCOUNT = USER_ID.parse("00000000-0000-4000-8000-000000000593");
const startTimer = fn((schedule: TimerSchedule) => Promise.resolve(schedule));
const TODAY = "2026-12-19";
const WORD_GOAL = 1000;
const DRAFT_WORDS = 640;
const DRAFT_PARAGRAPHS = 6;
const LOADED_MS = Date.now();

// The schedule starts relative to when the story loads, so the timer shows
// a work phase with time left.
const WORKING: TimerSchedule = {
  workMinutes: 25,
  breakMinutes: 5,
  startMs: LOADED_MS - WORK_ELAPSED_MINUTES * MINUTE_MS,
};

const NOTES: readonly EssayNote[] = [
  {
    id: "note-1",
    text: "Check the herbarium accession numbers before revising the second section.",
    createdAt: new Date("2026-12-18T16:30:00.000Z"),
  },
];

const ESSAY_VIEW: EssayToolsView = {
  id: ADDRESS.essayId,
  title: "Chapter Two Draft",
  count: DRAFT_WORDS,
  wordGoal: WORD_GOAL,
  paragraphCount: DRAFT_PARAGRAPHS,
  days: [
    { date: "2026-12-18", total: 150 },
    { date: TODAY, total: 80 },
  ],
  today: TODAY,
};

const ESSAY: {
  readonly address: EssayAddress;
  readonly view: EssayToolsView;
  readonly notes: readonly EssayNote[];
} = {
  address: ADDRESS,
  view: ESSAY_VIEW,
  notes: NOTES,
};

function withSchedule(
  schedule: TimerSchedule | undefined,
): (Story: ComponentType) => JSX.Element {
  // Each decorator builds its context value once, so every render reuses it.
  const timer: ContextType<typeof TimerContext> = {
    account: ACCOUNT,
    schedule,
    history: [],
    start: startTimer,
  };
  return (Story: ComponentType): JSX.Element => (
    <TimerContext value={timer}>
      <div className="min-w-0 max-w-sm">
        <Story />
      </div>
    </TimerContext>
  );
}

// The panel beside a grimoire. With an essay, it shows the essay's tabs and
// the time left in the running timer. Without one, it shows the timer alone.
const meta = preview.meta({
  title: "Views/Grimoires/Grimoire Panel",
  component: GrimoirePanel,
  tags: ["autodocs"],
  args: {
    questId: ADDRESS.questId,
  },
});

export const TimerOnly = meta.story({
  decorators: [withSchedule(undefined)],
});

export const TimerRunning = meta.story({
  decorators: [withSchedule(WORKING)],
});

export const WithEssay = meta.story({
  decorators: [withSchedule(undefined)],
  args: { essay: ESSAY },
});

export const WithEssayAndTimer = meta.story({
  decorators: [withSchedule(WORKING)],
  args: { essay: ESSAY },
});
