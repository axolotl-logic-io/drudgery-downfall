import type { StoryContext } from "@storybook/nextjs-vite";
import { fireEvent, fn, screen, within } from "storybook/test";
import { ActivityDialog } from "@/client/features/activities/activity-dialog.tsx";
import type { ActivityChoice } from "@/shared/contracts/activities.ts";
import type { Passage } from "@/shared/contracts/passages/passage.ts";
import type { Spell } from "@/shared/contracts/passages/spell.ts";
import {
  EVERY_DAY,
  MONDAY,
} from "@/shared/domain/activities/activity-hours.ts";
import { PASSAGE_ID } from "@/shared/domain/passages/passage.ts";
import { SPELL_ID } from "@/shared/domain/passages/spell.ts";
import { ACTIVITIES_COPY as COPY } from "@/shared/presentation/copy/activities.ts";
import preview from "../../../../.storybook/preview.tsx";

const CHOICES: readonly ActivityChoice[] = [
  {
    id: "00000000-0000-4000-8000-000000000501",
    name: "Tasks",
    grimoire: "Life",
  },
  {
    id: "00000000-0000-4000-8000-000000000502",
    name: "Drafting",
    grimoire: "Botanical Field Guide",
  },
];
// The dialog reads its choices once, as it opens.
const READ_CHOICES = Promise.resolve(CHOICES);
const EMPTY_CHOICES = Promise.resolve([]);
const LOADING_CHOICES: Promise<readonly ActivityChoice[]> =
  Promise.withResolvers<readonly ActivityChoice[]>().promise;
const UNREADABLE_CHOICES = Promise.resolve(undefined);

const WEEK: Passage = {
  id: PASSAGE_ID.parse("00000000-0000-4000-8000-000000000521"),
  name: "Week",
  type: "schedule",
  position: 2,
  version: 1,
};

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
    endMinute: 1439,
    color: 2,
    passageIds: ["00000000-0000-4000-8000-000000000501"],
  },
};

const meta = preview.meta({
  title: "Features/Activities/Activity Dialog",
  component: ActivityDialog,
  args: {
    choice: {
      kind: "add",
      text: "Morning chores",
      opener: null,
      choices: READ_CHOICES,
    },
    list: WEEK,
    contents: [RELAXATION],
    run: fn().mockResolvedValue(true),
    fallback: { current: null },
    onAdded: fn(),
    onClose: fn(),
  },
});

export const AddActivity = meta.story({});

export const EditActivity = meta.story({
  args: {
    choice: {
      kind: "edit",
      item: RELAXATION,
      opener: null,
      choices: READ_CHOICES,
    },
  },
});

export const NoTaskPassages = meta.story({
  args: {
    choice: {
      kind: "add",
      text: "Morning chores",
      opener: null,
      choices: EMPTY_CHOICES,
    },
  },
});

export const LoadingTaskPassages = meta.story({
  args: {
    choice: {
      kind: "add",
      text: "Morning chores",
      opener: null,
      choices: LOADING_CHOICES,
    },
  },
});

export const ChoicesUnavailable = meta.story({
  args: {
    choice: {
      kind: "add",
      text: "Morning chores",
      opener: null,
      choices: UNREADABLE_CHOICES,
    },
  },
});

export const EndBeforeStart = meta.story({
  play: async ({
    userEvent,
  }: Pick<StoryContext, "userEvent">): Promise<void> => {
    const dialog = within(
      await screen.findByRole("dialog", { name: COPY.addTitle(WEEK.name) }),
    );
    await userEvent.click(
      await dialog.findByRole("checkbox", { name: COPY.weekdays[MONDAY][0] }),
    );
    await fireEvent.change(dialog.getByLabelText(COPY.end), {
      target: { value: "00:00" },
    });
    await userEvent.click(dialog.getByRole("button", { name: COPY.add }));
    await dialog.findByText(COPY.problems.times);
  },
});
