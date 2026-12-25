import type { ComponentType, JSX } from "react";
import preview from "#.storybook/preview.tsx";
import { LIBRARY_COLLECTIONS } from "#storybook/shared/zotero.ts";
import { CollectionTree } from "@/components/features/zotero/collection-tree.tsx";
import { ZOTERO_COPY } from "@/copy/features/zotero/zotero.ts";

function fieldsetFrame(Story: ComponentType): JSX.Element {
  return (
    <fieldset>
      <legend className="sr-only">{ZOTERO_COPY.setup.collection}</legend>
      <Story />
    </fieldset>
  );
}

// A Zotero library's collections, each subcollection under its parent.
const meta = preview.meta({
  component: CollectionTree,
  args: { nodes: LIBRARY_COLLECTIONS, chosen: undefined },
  decorators: [fieldsetFrame],
});

export const NothingChosen = meta.story({});

export const SubcollectionChosen = meta.story({ args: { chosen: "HERBAR02" } });

export const WithoutCounts = meta.story({
  args: {
    nodes: LIBRARY_COLLECTIONS.map(({ key, name }) => ({
      key,
      name,
      count: undefined,
      children: [],
    })),
  },
});
