import type { StoryContext } from "@storybook/nextjs-vite";
import type { ComponentType, JSX } from "react";
import { expect, fn } from "storybook/test";
import { ReorderableList } from "@/components/base/reorderable-list.tsx";
import {
  REFERENCE_LIST,
  WORKS_COLUMNS,
} from "@/components/features/zotero/reference-classes.ts";
import { ReferenceRow } from "@/components/features/zotero/reference-row.tsx";
import type { ZoteroReference } from "@/domain/features/zotero/zotero-passage.ts";
import preview from "../../../../.storybook/preview.tsx";
import { POPULATED_ZOTERO, QUEST_ID } from "../../../fixtures/zotero.ts";

const onEdit = fn();
const onMove = fn(() => Promise.resolve(true));

// The passage's first reference that isFound accepts.
function referenceThat(
  isFound: (reference: ZoteroReference) => boolean,
): ZoteroReference {
  const reference = POPULATED_ZOTERO.references.find(isFound);
  if (reference === undefined) {
    throw new Error("The Zotero fixture has no such reference.");
  }
  return reference;
}

const CHECKED: ZoteroReference = referenceThat(
  ({ checked }) => checked === true,
);
const WAITING: ZoteroReference = referenceThat(
  ({ pending }) => pending !== undefined,
);
const BURIED: ZoteroReference = referenceThat(({ buried }) => buried);

function listFrame(Story: ComponentType): JSX.Element {
  return (
    <div className={WORKS_COLUMNS}>
      <ReorderableList
        className={REFERENCE_LIST}
        label={POPULATED_ZOTERO.list.name}
        onMove={onMove}
      >
        <Story />
      </ReorderableList>
    </div>
  );
}

// One reference of a Zotero List, with its checkmark, actions, and notes.
const meta = preview.meta({
  component: ReferenceRow,
  tags: ["autodocs"],
  args: {
    questId: QUEST_ID,
    listId: POPULATED_ZOTERO.list.id,
    reference: CHECKED,
    checkmarks: "markable",
    numerals: ["i"],
    notesOpen: true,
    actionsRef: null,
    onEdit,
  },
  decorators: [listFrame],
});

export const Markable = meta.story({});

export const ChecksShown = meta.story({ args: { checkmarks: "shown" } });

export const ChecksHidden = meta.story({ args: { checkmarks: "hidden" } });

export const NotesClosed = meta.story({ args: { notesOpen: false } });

export const WaitingToSync = meta.story({ args: { reference: WAITING } });

export const Buried = meta.story({
  args: { reference: BURIED, numerals: [] },
});

export const Unchecked = meta.story({
  play: async ({
    canvas,
    userEvent,
  }: Pick<StoryContext, "canvas" | "userEvent">): Promise<void> => {
    await userEvent.click(canvas.getByRole("checkbox"));
    await expect(onEdit).toHaveBeenCalledWith({
      kind: "mark",
      id: CHECKED.id,
      checked: false,
    });
  },
});
