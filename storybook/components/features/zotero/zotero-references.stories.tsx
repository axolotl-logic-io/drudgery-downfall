import { fn } from "storybook/test";
import preview from "#.storybook/preview.tsx";
import { GOAL, POPULATED_ZOTERO } from "#storybook/shared/zotero.ts";
import { ZoteroReferences } from "@/web/features/zotero/zotero-references.tsx";

const { passage, references }: typeof POPULATED_ZOTERO = POPULATED_ZOTERO;

const meta = preview.meta({
  component: ZoteroReferences,
  args: {
    goalId: GOAL,
    passageId: passage.id,
    label: passage.name ?? "",
    references,
    showChange: fn(),
    checkable: true,
    search: "",
    hideChecked: false,
    onClearFilter: fn(),
  },
});

export const NotCheckable = meta.story({ args: { checkable: false } });

export const NoMatch = meta.story({ args: { search: "botany" } });

export const Filtered = meta.story({
  args: { hideChecked: true },
});
