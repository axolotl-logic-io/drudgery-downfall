import type { ComponentType, JSX } from "react";
import { CollectionTree } from "@/components/features/zotero/collection-tree.tsx";
import { ZOTERO_COPY } from "@/copy/features/zotero/zotero.ts";
import preview from "../../../../.storybook/preview.tsx";
import { COLLECTIONS } from "../../../fixtures/zotero.ts";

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
  tags: ["autodocs"],
  args: { nodes: COLLECTIONS, chosen: undefined },
  decorators: [fieldsetFrame],
});

export const NothingChosen = meta.story({});

export const SubcollectionChosen = meta.story({ args: { chosen: "HERBAR02" } });

export const WithoutCounts = meta.story({
  args: {
    nodes: COLLECTIONS.map(({ key, name }) => ({
      key,
      name,
      count: undefined,
      children: [],
    })),
  },
});
