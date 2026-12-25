"use client";

import { useTranslations } from "next-intl";
import type { JSX, Ref } from "react";
import { ActionsMenu, MenuAction } from "@/components/base/actions-menu.tsx";
import { ReorderHandle } from "@/components/base/reorder-handle.tsx";
import { ReorderableItem } from "@/components/base/reorderable-item.tsx";
import { TaskCheck } from "@/components/base/task-check.tsx";
import { REFERENCE_ROW } from "@/components/features/zotero/reference-classes.ts";
import { ReferenceEntry } from "@/components/features/zotero/reference-entry.tsx";
import type { ReferenceChange } from "@/domain/features/zotero/zotero.ts";
import type { ZoteroReference } from "@/domain/features/zotero/zotero-passage.ts";
import { plainText } from "@/util/features/zotero/entry-text.ts";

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
  const t = useTranslations();
  const text = plainText(reference.entry);
  function toggle(): void {
    onSave({ kind: "mark", id: reference.id, checked: !reference.checked });
  }
  function bury(): void {
    onSave({ kind: "bury", id: reference.id, buried: !reference.buried });
  }
  let burialIcon: "bury" | "unbury" = "bury";
  let burialLabel: string = t("zotero.list.bury");
  if (reference.buried) {
    burialIcon = "unbury";
    burialLabel = t("zotero.list.unbury");
  }
  return (
    <ReorderableItem id={reference.id} className={REFERENCE_ROW}>
      {checkable === true && (
        <TaskCheck
          checked={reference.checked}
          onChange={toggle}
          label={t("zotero.list.check", { entry: text })}
        />
      )}
      <ReferenceEntry entry={reference.entry}>
        {reference.href !== null && (
          <a
            className="inline-flex min-h-target items-center self-start text-sm text-muted underline underline-offset-2 hover:text-foreground"
            href={reference.href}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={t("zotero.list.openInZoteroFor", { entry: text })}
          >
            {t("zotero.list.openInZotero")}
          </a>
        )}
      </ReferenceEntry>
      <span>
        <ReorderHandle id={reference.id} text={text} />
        <ActionsMenu
          label={t("zotero.list.actions", { entry: text })}
          triggerRef={actionsRef}
        >
          <MenuAction icon={burialIcon} onSelect={bury}>
            {burialLabel}
          </MenuAction>
        </ActionsMenu>
      </span>
    </ReorderableItem>
  );
}

export { ReferenceRow };
