import { GrimoireOverview } from "@/components/features/grimoires/grimoire-folio.tsx";
import preview from "../../../../.storybook/preview.tsx";
import { PASSAGES, PINS } from "../../../fixtures/grimoires.ts";
import { THESIS_ID } from "../../../fixtures/passages.ts";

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
    pins: PINS,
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
