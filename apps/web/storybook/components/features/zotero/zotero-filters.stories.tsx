import type { JSX } from "react";
import type { ReferenceFilters } from "@/components/features/zotero/reference-view.ts";
import { ZoteroFilterMenu } from "@/components/features/zotero/zotero-filters.tsx";
import preview from "../../../../.storybook/preview.tsx";
import { StoryState } from "../../../fixtures/story-state.tsx";
import { NO_FILTERS } from "../../../fixtures/zotero.ts";

function filterMenu(
  filters: ReferenceFilters,
  change: (next: ReferenceFilters) => void,
): JSX.Element {
  return (
    <ZoteroFilterMenu checkable={true} filters={filters} onChange={change} />
  );
}

// The menu that filters a Zotero List passage's references, such as
// hiding checked ones or showing only those with notes.
const meta = preview.meta({
  component: ZoteroFilterMenu,
  tags: ["autodocs"],
});

export const FilterMenu = meta.story({
  render: () => <StoryState initial={NO_FILTERS} view={filterMenu} />,
});
