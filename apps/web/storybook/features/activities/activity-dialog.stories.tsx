import { fn } from "storybook/test";
import { ActivityDialog } from "@/client/features/activities/activity-dialog.tsx";
import type { ActivityChoice } from "@/shared/contracts/activities.ts";
import type { Passage } from "@/shared/contracts/passages/passage.ts";
import type { Spell } from "@/shared/contracts/passages/spell.ts";
import { EVERY_DAY } from "@/shared/domain/activities/activity-hours.ts";
import { PASSAGE_ID } from "@/shared/domain/passages/passage.ts";
import { SPELL_ID } from "@/shared/domain/passages/spell.ts";
import preview from "../../../.storybook/preview.tsx";

const CHOICES: readonly ActivityChoice[] = [
  {
    id: "00000000-0000-4000-8000-000000000501",
    name: "Tasks",
    grimoire: "Life",
    tasks: [
      { id: "00000000-0000-4000-8000-000000000511", text: "Water the ferns" },
      { id: "00000000-0000-4000-8000-000000000512", text: "Evening walk" },
    ],
  },
  {
    id: "00000000-0000-4000-8000-000000000502",
    name: "Drafting",
    grimoire: "Botanical Field Guide",
    tasks: [
      {
        id: "00000000-0000-4000-8000-000000000513",
        text: "Revise chapter two introduction",
      },
    ],
  },
];
// The dialog reads its choices once, as it opens.
const READ_CHOICES = Promise.resolve(CHOICES);
const UNREADABLE_CHOICES = Promise.resolve(undefined);

const WEEK: Passage = {
  id: PASSAGE_ID.parse("00000000-0000-4000-8000-000000000521"),
  name: "Week",
  type: "schedule",
  position: 2,
  version: 1,
};

// 8:00 PM until midnight, which the end time shows as 12:00 AM.
const RELAXATION: Spell = {
  id: SPELL_ID.parse("00000000-0000-4000-8000-000000000531"),
  text: "Relaxation",
  taskNumber: null,
  checkedOff: false,
  recurring: false,
  cadence: "daily",
  day: null,
  createdAt: new Date("2026-04-01T14:00:00Z"),
  activity: {
    days: [...EVERY_DAY],
    startMinute: 1200,
    endMinute: 1440,
    color: 2,
    passageIds: [],
    taskIds: ["00000000-0000-4000-8000-000000000512"],
  },
};

const FALLBACK = { current: null };

const meta = preview.meta({
  title: "Features/Activities/Activity Dialog",
  component: ActivityDialog,
});

export const AddActivity = meta.story({
  render: () => (
    <ActivityDialog
      choice={{
        kind: "add",
        text: "Morning chores",
        opener: null,
        choices: READ_CHOICES,
      }}
      list={WEEK}
      contents={[RELAXATION]}
      run={fn()}
      fallback={FALLBACK}
      onAdded={fn()}
      onClose={fn()}
    />
  ),
});

export const EditEndsAtMidnight = meta.story({
  render: () => (
    <ActivityDialog
      choice={{
        kind: "edit",
        item: RELAXATION,
        opener: null,
        choices: READ_CHOICES,
      }}
      list={WEEK}
      contents={[RELAXATION]}
      run={fn()}
      fallback={FALLBACK}
      onAdded={fn()}
      onClose={fn()}
    />
  ),
});

export const ChoicesUnavailable = meta.story({
  render: () => (
    <ActivityDialog
      choice={{
        kind: "add",
        text: "",
        opener: null,
        choices: UNREADABLE_CHOICES,
      }}
      list={WEEK}
      contents={[]}
      run={fn()}
      fallback={FALLBACK}
      onAdded={fn()}
      onClose={fn()}
    />
  ),
});
