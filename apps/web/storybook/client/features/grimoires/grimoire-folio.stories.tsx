import { GrimoireOverview } from "@/client/features/grimoires/grimoire-folio.tsx";
import preview from "../../../../.storybook/preview.tsx";
import { PASSAGES, PINS, TODAY } from "../../../fixtures/grimoires.ts";
import { THESIS_ID } from "../../../fixtures/passages.ts";

const meta = preview.meta({
  title: "Features/Grimoires/Grimoire Overview",
  component: GrimoireOverview,
  parameters: {
    layout: "padded",
  },
});

export const Populated = meta.story({
  args: {
    questId: THESIS_ID,
    passages: PASSAGES,
    pins: PINS,
    tallies: undefined,
    newPassageZotero: undefined,
    today: TODAY,
  },
});

export const NothingPinned = meta.story({
  args: {
    questId: THESIS_ID,
    passages: PASSAGES,
    pins: [],
    tallies: undefined,
    newPassageZotero: undefined,
    today: TODAY,
  },
});

export const EmptyGrimoire = meta.story({
  args: {
    questId: THESIS_ID,
    passages: [],
    pins: [],
    tallies: undefined,
    newPassageZotero: undefined,
    today: TODAY,
  },
});
