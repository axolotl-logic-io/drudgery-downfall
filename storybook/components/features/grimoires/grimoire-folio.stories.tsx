import preview from "#.storybook/preview.tsx";
import { PASSAGE_PINS, PASSAGES } from "#storybook/shared/grimoires.ts";
import { THESIS_ID } from "#storybook/shared/passages.ts";
import { GrimoireOverview } from "@/components/features/grimoires/grimoire-folio.tsx";

const meta = preview.meta({
  component: GrimoireOverview,
  parameters: {
    layout: "padded",
  },
});

export const Populated = meta.story({
  args: {
    grimoireId: THESIS_ID,
    passages: PASSAGES,
    pins: PASSAGE_PINS,
    tallies: undefined,
    newPassageZotero: undefined,
  },
});

export const NothingPinned = meta.story({
  args: {
    grimoireId: THESIS_ID,
    passages: PASSAGES,
    pins: [],
    tallies: undefined,
    newPassageZotero: undefined,
  },
});

export const EmptyGrimoire = meta.story({
  args: {
    grimoireId: THESIS_ID,
    passages: [],
    pins: [],
    tallies: undefined,
    newPassageZotero: undefined,
  },
});
