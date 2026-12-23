import { fn } from "storybook/test";
import { ZoteroReferences } from "@/components/features/zotero/zotero-references.tsx";
import preview from "../../../../.storybook/preview.tsx";
import { POPULATED_ZOTERO, QUEST_ID } from "../../../fixtures/zotero.ts";

const { list, references }: typeof POPULATED_ZOTERO = POPULATED_ZOTERO;

// A Zotero List passage's references, with their checkmarks and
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
    checkable: true,
    search: "",
    hideChecked: false,
    onClearFilter: fn(),
  },
});

export const Checkable = meta.story({});

export const NotCheckable = meta.story({ args: { checkable: false } });

export const Searched = meta.story({ args: { search: "botany" } });

export const Filtered = meta.story({
  args: { hideChecked: true },
});
