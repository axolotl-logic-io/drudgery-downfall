import preview from "#.storybook/preview.tsx";
import { ENTRIES } from "#storybook/shared/grimoire-entries.ts";
import {
  FOLIOS,
  FOUND,
  GRIMOIRE_PINS,
} from "#storybook/shared/grimoire-folios.ts";
import { Grimoires } from "@/components/features/grimoires/grimoires.tsx";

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
      pins: GRIMOIRE_PINS,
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
    browsing: { entries: [], pins: [], folios: [] },
    found: undefined,
  },
});
