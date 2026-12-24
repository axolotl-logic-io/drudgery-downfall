import type { ComponentType, JSX } from "react";
import { fn } from "storybook/test";
import { ReorderableList } from "@/components/base/reorderable-list.tsx";
import { REFERENCE_LIST } from "@/components/features/zotero/reference-classes.ts";
import { ReferenceRow } from "@/components/features/zotero/reference-row.tsx";
import type { ZoteroReference } from "@/domain/features/zotero/zotero-passage.ts";
import preview from "../../../../.storybook/preview.tsx";
import { POPULATED_ZOTERO } from "../../../shared/zotero.ts";

const onMove = fn(() => Promise.resolve(true));

// The passage's first reference that isFound accepts.
function referenceThat(
  isFound: (reference: ZoteroReference) => boolean,
): ZoteroReference {
  const reference = POPULATED_ZOTERO.references.find(isFound);
  if (reference === undefined) {
    throw new Error("The Zotero samples have no such reference.");
  }
  return reference;
}

const CHECKED: ZoteroReference = referenceThat(({ checked }) => checked);
const UNCHECKED: ZoteroReference = referenceThat(({ checked }) => !checked);
const BURIED: ZoteroReference = referenceThat(({ buried }) => buried);

function listFrame(Story: ComponentType): JSX.Element {
  return (
    <ReorderableList
      className={REFERENCE_LIST}
      label={POPULATED_ZOTERO.passage.name}
      onMove={onMove}
    >
      <Story />
    </ReorderableList>
  );
}

// One reference of a Zotero List, with its checkmark and actions.
const meta = preview.meta({
  component: ReferenceRow,
  args: {
    reference: CHECKED,
    checkable: true,
    actionsRef: null,
    onSave: fn(),
  },
  decorators: [listFrame],
});

export const Checked = meta.story({});

export const Unchecked = meta.story({ args: { reference: UNCHECKED } });

export const NotCheckable = meta.story({ args: { checkable: false } });

export const Buried = meta.story({ args: { reference: BURIED } });
