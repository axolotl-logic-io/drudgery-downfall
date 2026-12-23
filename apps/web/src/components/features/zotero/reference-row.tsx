"use client";

import { type JSX, type Ref, useCallback } from "react";
import { ActionsMenu, MenuAction } from "@/components/base/actions-menu.tsx";
import { ReorderHandle } from "@/components/base/reorder-handle.tsx";
import { ReorderableItem } from "@/components/base/reorderable-item.tsx";
import { TaskCheck } from "@/components/base/task-check.tsx";
import { Notes } from "@/components/features/passages/notes.tsx";
import { ZOTERO_COPY } from "@/copy/features/zotero/zotero.ts";
import type { PassageId } from "@/domain/features/passages/passage.ts";
import type { ReferenceChange } from "@/domain/features/zotero/zotero.ts";
import type { ZoteroReference } from "@/domain/features/zotero/zotero-passage.ts";
import type { GrimoireId } from "@/domain/shared/ids.ts";
import { plainText } from "@/util/features/zotero/entry-text.ts";
import { REFERENCE_ROW } from "./reference-classes.ts";
import { ReferenceEntry } from "./reference-entry.tsx";
import { isShownChecked } from "./reference-view.ts";

const COPY: typeof ZOTERO_COPY.list = ZOTERO_COPY.list;
const WORKS_ROW = `${REFERENCE_ROW} flex-wrap @works/works:flex-nowrap @works/works:gap-4`;

// One reference: its checkmark, when the list shows them, its entry keyed
// to its notes, a link to the item in Zotero, its actions, and its notes
// beside it.
function ReferenceRow({
  questId,
  listId,
  reference,
  checkmarks,
  numerals,
  notesOpen,
  actionsRef,
  onEdit,
}: {
  readonly questId: GrimoireId;
  readonly listId: PassageId;
  readonly reference: ZoteroReference;
  readonly checkmarks: "markable" | "shown" | "hidden";
  readonly numerals: readonly string[];
  readonly notesOpen: boolean;
  readonly actionsRef: Ref<HTMLButtonElement>;
  readonly onEdit: (change: ReferenceChange) => void;
}): JSX.Element {
  const text = plainText(reference.entry);
  const checked = isShownChecked(reference);
  const toggle = useCallback((): void => {
    onEdit({ kind: "mark", id: reference.id, checked: !checked });
  }, [checked, onEdit, reference.id]);
  const bury = useCallback((): void => {
    onEdit({ kind: "bury", id: reference.id, buried: !reference.buried });
  }, [onEdit, reference.buried, reference.id]);
  let burialIcon: "bury" | "unbury" = "bury";
  let burialLabel: string = COPY.bury;
  if (reference.buried) {
    burialIcon = "unbury";
    burialLabel = COPY.unbury;
  }
  let onChange: (() => void) | undefined;
  if (checkmarks === "markable") {
    onChange = toggle;
  }
  return (
    <ReorderableItem
      id={reference.id}
      className={WORKS_ROW}
      data-pending={reference.pending !== undefined}
    >
      {checkmarks !== "hidden" && (
        <TaskCheck
          checked={checked}
          onChange={onChange}
          disabled={checkmarks !== "markable"}
          label={COPY.check(text)}
        />
      )}
      <ReferenceEntry entry={reference.entry} numerals={numerals}>
        <span className="flex flex-wrap gap-3 text-sm">
          {reference.pending !== undefined && (
            <span className="text-sm text-muted italic">{COPY.waiting}</span>
          )}
          {reference.href !== undefined && (
            <a
              className="text-muted underline underline-offset-2 hover:text-foreground"
              href={reference.href}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={COPY.openInZoteroFor(text)}
            >
              {COPY.openInZotero}
            </a>
          )}
        </span>
      </ReferenceEntry>
      <span>
        <ReorderHandle id={reference.id} text={text} />
        <ActionsMenu label={COPY.actions(text)} triggerRef={actionsRef}>
          <MenuAction icon={burialIcon} onSelect={bury}>
            {burialLabel}
          </MenuAction>
        </ActionsMenu>
      </span>
      <Notes
        place={{ questId, listId, referenceId: reference.id }}
        entry={text}
        notes={reference.notes}
        numerals={numerals}
        open={notesOpen}
      />
    </ReorderableItem>
  );
}

export { ReferenceRow };
