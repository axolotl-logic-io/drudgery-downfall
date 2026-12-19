import type { JSX } from "react";
import { fn } from "storybook/test";
import { ZoteroFilterMenu } from "@/client/features/zotero/zotero-filters.tsx";
import { ReconnectForm } from "@/client/features/zotero/zotero-passage-page.tsx";
import {
  PinnedZoteroReferences,
  ZoteroReferences,
} from "@/client/features/zotero/zotero-references.tsx";
import { grimoirePath } from "@/shared/presentation/grimoires/grimoire-path.ts";
import type { ReferenceFilters } from "@/shared/presentation/zotero/reference-view.ts";
import preview from "../../../.storybook/preview.tsx";
import { StoryState } from "../../fixtures/story-state.tsx";
import { POPULATED_ZOTERO, QUEST_ID } from "../../fixtures/zotero.ts";

const { list, references }: typeof POPULATED_ZOTERO = POPULATED_ZOTERO;
const NO_FILTERS: ReferenceFilters = {
  hideChecked: false,
  withNotes: false,
  uncheckedOrNotes: false,
};
const onPin = fn();

function filterMenu(
  filters: ReferenceFilters,
  change: (next: ReferenceFilters) => void,
): JSX.Element {
  return (
    <ZoteroFilterMenu checkable={true} filters={filters} onChange={change} />
  );
}

// A Zotero Collection list's references, with their checkmarks, notes, and
// actions, as its page lists them.
const meta = preview.meta({
  title: "Features/Zotero/Zotero References",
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

export const FilterMenu = meta.story({
  render: () => <StoryState initial={NO_FILTERS} view={filterMenu} />,
});

export const Reconnect = meta.story({
  render: () => (
    <ReconnectForm
      label="Connect Zotero"
      questId={QUEST_ID}
      section={list.id}
      write={true}
    />
  ),
});
