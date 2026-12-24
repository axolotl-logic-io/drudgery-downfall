import type { JSX } from "react";
import { ZoteroFilterMenu } from "@/components/features/zotero/zotero-filters.tsx";
import preview from "../../../../.storybook/preview.tsx";
import { playOpen } from "../../../shared/play-open.ts";
import { StoryState } from "../../../shared/story-state.tsx";

function filterMenu(
  isHidingChecked: boolean,
  change: (next: boolean) => void,
): JSX.Element {
  return <ZoteroFilterMenu hideChecked={isHidingChecked} onChange={change} />;
}

// The menu that hides a Zotero List passage's checked references.
const meta = preview.meta({
  component: ZoteroFilterMenu,
  play: playOpen("menu"),
});

export const FilterMenu = meta.story({
  render: () => <StoryState initial={false} view={filterMenu} />,
});
