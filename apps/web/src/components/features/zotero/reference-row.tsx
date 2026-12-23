"use client";

import { type JSX, type Ref, useCallback } from "react";
import { ActionsMenu, MenuAction } from "@/components/base/actions-menu.tsx";
import { ReorderHandle } from "@/components/base/reorder-handle.tsx";
import { ReorderableItem } from "@/components/base/reorderable-item.tsx";
import { TaskCheck } from "@/components/base/task-check.tsx";
import { ZOTERO_COPY } from "@/copy/features/zotero/zotero.ts";
import type { ReferenceChange } from "@/domain/features/zotero/zotero.ts";
import type { ZoteroReference } from "@/domain/features/zotero/zotero-passage.ts";
import { plainText } from "@/util/features/zotero/entry-text.ts";
import { REFERENCE_ROW } from "./reference-classes.ts";
import { ReferenceEntry } from "./reference-entry.tsx";

const COPY: typeof ZOTERO_COPY.list = ZOTERO_COPY.list;

// One reference: its checkmark, when the list is checkable, its entry, a
// link to the item in Zotero, and its actions.
function ReferenceRow({
  reference,
  checkable,
  actionsRef,
  onEdit,
}: {
  readonly reference: ZoteroReference;
  readonly checkable: boolean;
  readonly actionsRef: Ref<HTMLButtonElement>;
  readonly onEdit: (change: ReferenceChange) => void;
}): JSX.Element {
  const text = plainText(reference.entry);
  const toggle = useCallback((): void => {
    onEdit({ kind: "mark", id: reference.id, checked: !reference.checked });
  }, [onEdit, reference.checked, reference.id]);
  const bury = useCallback((): void => {
    onEdit({ kind: "bury", id: reference.id, buried: !reference.buried });
  }, [onEdit, reference.buried, reference.id]);
  let burialIcon: "bury" | "unbury" = "bury";
  let burialLabel: string = COPY.bury;
  if (reference.buried) {
    burialIcon = "unbury";
    burialLabel = COPY.unbury;
  }
  return (
    <ReorderableItem id={reference.id} className={REFERENCE_ROW}>
      {checkable === true && (
        <TaskCheck
          checked={reference.checked}
          onChange={toggle}
          label={COPY.check(text)}
        />
      )}
      <ReferenceEntry entry={reference.entry}>
        {reference.href !== undefined && (
          <a
            className="self-start text-sm text-muted underline underline-offset-2 hover:text-foreground"
            href={reference.href}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={COPY.openInZoteroFor(text)}
          >
            {COPY.openInZotero}
          </a>
        )}
      </ReferenceEntry>
      <span>
        <ReorderHandle id={reference.id} text={text} />
        <ActionsMenu label={COPY.actions(text)} triggerRef={actionsRef}>
          <MenuAction icon={burialIcon} onSelect={bury}>
            {burialLabel}
          </MenuAction>
        </ActionsMenu>
      </span>
    </ReorderableItem>
  );
}

export { ReferenceRow };
