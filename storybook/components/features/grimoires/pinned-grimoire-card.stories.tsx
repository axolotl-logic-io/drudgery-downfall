import { fn } from "storybook/test";
import preview from "#.storybook/preview.tsx";
import {
  LIFE_ENTRY,
  THESIS_ENTRY,
} from "#storybook/shared/grimoire-entries.ts";
import { PASSAGES } from "#storybook/shared/grimoires.ts";
import { LIFE_ID, TASKS, THESIS_ID } from "#storybook/shared/passages.ts";
import type { GrimoireFolio } from "@/components/features/grimoires/grimoire-folios.ts";
import { PinnedGrimoireCard } from "@/components/features/grimoires/pinned-grimoire-card.tsx";

const THESIS_FOLIO: GrimoireFolio = {
  id: THESIS_ID,
  passages: PASSAGES,
  defaultPassages: [TASKS.id],
  tallies: undefined,
};

const meta = preview.meta({
  component: PinnedGrimoireCard,
  parameters: {
    layout: "padded",
  },
  args: {
    onPin: fn(),
    onShow: fn(),
  },
});

export const SinglePassage = meta.story({
  args: {
    entry: THESIS_ENTRY,
    folio: THESIS_FOLIO,
    selected: null,
    shown: PASSAGES.filter(({ passage }) => passage.id === TASKS.id),
  },
});

export const PairedPassages = meta.story({
  args: {
    entry: THESIS_ENTRY,
    folio: THESIS_FOLIO,
    selected: PASSAGES.map(({ passage }) => passage.id),
    shown: PASSAGES,
  },
});

// A grimoire just after the user pins it, before its passages arrive.
export const JustPinned = meta.story({
  args: {
    entry: LIFE_ENTRY,
    folio: undefined,
    selected: null,
    shown: [],
  },
});

export const WithoutPassages = meta.story({
  args: {
    entry: { ...LIFE_ENTRY, openTasks: 0, passageCount: 0 },
    folio: {
      id: LIFE_ID,
      passages: [],
      defaultPassages: [],
      tallies: undefined,
    },
    selected: null,
    shown: [],
  },
});
