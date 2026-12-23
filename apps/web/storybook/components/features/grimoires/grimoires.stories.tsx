import { Grimoires } from "@/components/features/grimoires/grimoires.tsx";
import preview from "../../../../.storybook/preview.tsx";
import { ENTRIES } from "../../../fixtures/grimoire-entries.ts";
import { FOLIOS, FOUND, PINS } from "../../../fixtures/grimoire-folios.ts";

const meta = preview.meta({
  // Without a title, Storybook drops a file name that repeats its folder's.
  title: "components/features/grimoires/grimoires",
  component: Grimoires,
  parameters: {
    layout: "padded",
  },
});

export const Populated = meta.story({
  args: {
    query: "",
    browsing: {
      entries: ENTRIES,
      needsLife: false,
      pins: PINS,
      folios: FOLIOS,
    },
    found: undefined,
  },
});

export const SearchMatches = meta.story({
  args: { query: "chapter", browsing: undefined, found: FOUND },
});

export const NoSearchMatches = meta.story({
  args: {
    query: "constellation",
    browsing: undefined,
    found: { grimoires: [], passages: [] },
  },
});

export const NoGrimoires = meta.story({
  args: {
    query: "",
    browsing: { entries: [], needsLife: false, pins: [], folios: [] },
    found: undefined,
  },
});
