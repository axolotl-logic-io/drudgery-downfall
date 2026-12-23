"use client";

import type { JSX, Ref } from "react";
import { ActionsMenu, MenuAction } from "@/components/base/actions-menu.tsx";
import { ReorderHandle } from "@/components/base/reorder-handle.tsx";
import { ReorderableItem } from "@/components/base/reorderable-item.tsx";
import { TaskCheck } from "@/components/base/task-check.tsx";
import { REFERENCE_ROW } from "@/components/features/zotero/reference-classes.ts";
import { ReferenceEntry } from "@/components/features/zotero/reference-entry.tsx";
import { ZOTERO_COPY } from "@/copy/features/zotero/zotero.ts";
import type { ReferenceChange } from "@/domain/features/zotero/zotero.ts";
import type { ZoteroReference } from "@/domain/features/zotero/zotero-passage.ts";
import { plainText } from "@/util/features/zotero/entry-text.ts";

const COPY: typeof ZOTERO_COPY.list = ZOTERO_COPY.list;

// One reference: its checkmark, when the passage is checkable, its entry, a
// link to the item in Zotero, and its actions.
function ReferenceRow({
  reference,
  checkable,
  actionsRef,
  onSave,
}: {
  readonly reference: ZoteroReference;
  readonly checkable: boolean;
  readonly actionsRef: Ref<HTMLButtonElement>;
  readonly onSave: (change: ReferenceChange) => void;
}): JSX.Element {
  const text = plainText(reference.entry);
  function toggle(): void {
    onSave({ kind: "mark", id: reference.id, checked: !reference.checked });
  }
  function bury(): void {
    onSave({ kind: "bury", id: reference.id, buried: !reference.buried });
  }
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
            className="inline-flex min-h-target items-center self-start text-sm text-muted underline underline-offset-2 hover:text-foreground"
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
