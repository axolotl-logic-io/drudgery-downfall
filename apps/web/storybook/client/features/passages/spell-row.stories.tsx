import type { ComponentType, JSX } from "react";
import { fn } from "storybook/test";
import { SpellRow } from "@/client/features/passages/spell-row.tsx";
import { dayWords } from "@/shared/presentation/dates/date-words.ts";
import preview from "../../../../.storybook/preview.tsx";
import {
  COMING_DATE,
  DEADLINES,
  DONE_TASK,
  OPEN_TASK,
  PAST_DATE,
  RECURRING_TASK,
  TASKS,
  TODAY,
} from "../../../fixtures/passages.ts";

const meta = preview.meta({
  title: "Features/Passages/Spell Row",
  component: SpellRow,
  tags: ["autodocs"],
  args: {
    item: OPEN_TASK,
    list: TASKS,
    run: fn((): Promise<boolean> => Promise.resolve(true)),
    busy: false,
    match: "",
    compact: false,
    showNumber: true,
    layout: "rows",
    showMove: fn(),
    onEdit: fn(),
  },
  decorators: [
    (Story: ComponentType): JSX.Element => (
      <ul className="flex flex-col">
        <Story />
      </ul>
    ),
  ],
});

export const OpenTask = meta.story({});

export const Recurring = meta.story({ args: { item: RECURRING_TASK } });

export const CheckedOff = meta.story({ args: { item: DONE_TASK } });

export const Matching = meta.story({ args: { match: "argument" } });

export const Compact = meta.story({
  args: { compact: true, showNumber: false },
});

export const Busy = meta.story({ args: { busy: true } });

export const ComingDate = meta.story({
  args: {
    item: COMING_DATE,
    list: DEADLINES,
    showNumber: false,
    dated: { words: dayWords("2026-04-15", TODAY), fresh: true },
  },
});

export const PastDate = meta.story({
  args: {
    item: PAST_DATE,
    list: DEADLINES,
    showNumber: false,
    dated: { words: dayWords("2026-04-04", TODAY), fresh: false },
  },
});
