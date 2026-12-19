import type { JSX } from "react";
import { ZoteroFilterMenu } from "@/client/features/zotero/zotero-filters.tsx";
import type { ReferenceFilters } from "@/shared/presentation/zotero/reference-view.ts";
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

// The menu that filters a Zotero Collection list's references, such as
// hiding checked ones or showing only those with notes.
const meta = preview.meta({
  title: "Features/Zotero/Zotero Filters",
  component: ZoteroFilterMenu,
  tags: ["autodocs"],
});

export const FilterMenu = meta.story({
  render: () => <StoryState initial={NO_FILTERS} view={filterMenu} />,
});
