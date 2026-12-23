import { fn } from "storybook/test";
import { PinnedZoteroReferences } from "@/components/features/zotero/pinned-zotero-references.tsx";
import { ZoteroReferences } from "@/components/features/zotero/zotero-references.tsx";
import { grimoirePath } from "@/util/features/grimoires/grimoire-path.ts";
import preview from "../../../../.storybook/preview.tsx";
import {
  NO_FILTERS,
  POPULATED_ZOTERO,
  QUEST_ID,
} from "../../../fixtures/zotero.ts";

const { list, references }: typeof POPULATED_ZOTERO = POPULATED_ZOTERO;
const onPin = fn();

// A Zotero List passage's references, with their checkmarks, notes, and
// actions, as its page lists them.
const meta = preview.meta({
  component: ZoteroReferences,
  tags: ["autodocs"],
  args: {
    questId: QUEST_ID,
    listId: list.id,
    label: list.name,
    references,
    showChange: fn(),
    checkmarks: "markable",
    notesOpen: true,
    search: "",
    filters: NO_FILTERS,
    onClearFilters: fn(),
  },
});

export const Markable = meta.story({});

export const ChecksShown = meta.story({
  args: { checkmarks: "shown", notesOpen: false },
});

export const Searched = meta.story({ args: { search: "botany" } });

export const Filtered = meta.story({
  args: { filters: { ...NO_FILTERS, hideChecked: true } },
});

export const Pinned = meta.story({
  render: () => (
    <PinnedZoteroReferences
      href={grimoirePath(QUEST_ID, list.id)}
      list={list}
      onPin={onPin}
      references={references}
    />
  ),
});
