"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import type { JSX } from "react";
import {
  ActionsMenu,
  MenuAction,
  MenuLink,
} from "@/components/base/actions-menu.tsx";
import { Button } from "@/components/base/button.tsx";
import { Icon } from "@/components/base/icon.tsx";
import { ReorderHandle } from "@/components/base/reorder-handle.tsx";
import { ReorderableItem } from "@/components/base/reorderable-item.tsx";
import type {
  OutlineDialogMode,
  OutlineRow,
} from "@/components/features/essays/outline-view.ts";
import type { EssayAddress } from "@/domain/features/essays/essay-address.ts";
import type { Destination, NodeId } from "@/domain/features/essays/outline.ts";
import { paragraphPath } from "@/util/features/essays/essay-path.ts";
import { formatCount } from "@/util/shared/count.ts";

function EssayNode({
  row,
  preview,
  address,
  folded,
  marked,
  busy,
  onToggle,
  onMove,
  onOpenDialog,
  onRemove,
}: {
  readonly row: OutlineRow;
  readonly preview: string | undefined;
  readonly address: EssayAddress;
  readonly folded: boolean;
  readonly marked: boolean;
  readonly busy: boolean;
  readonly onToggle: (id: NodeId) => void;
  readonly onMove: (id: NodeId, to: Destination) => void;
  readonly onOpenDialog: (mode: OutlineDialogMode) => void;
  readonly onRemove: (id: NodeId) => void;
}): JSX.Element {
  const t = useTranslations();
  const { node, depth, count, up, down } = row;
  const label = node.kind === "section" ? node.name : (preview ?? "");
  function fold(): void {
    onToggle(node.id);
  }
  function moveUp(): void {
    if (up !== undefined) {
      onMove(node.id, up);
    }
  }
  function moveDown(): void {
    if (down !== undefined) {
      onMove(node.id, down);
    }
  }
  function moveTo(): void {
    onOpenDialog({ kind: "move", node });
  }
  function rename(): void {
    onOpenDialog({ kind: "rename", node });
  }
  function unfold(): void {
    if (folded) {
      onToggle(node.id);
    }
  }
  function addInside(): void {
    onOpenDialog({
      kind: "section",
      place: { kind: "inside", id: node.id },
    });
  }
  function removeNode(): void {
    onRemove(node.id);
  }
  let size = t("essay.sectionCount", { count });
  let sizeLabel = t("essay.paragraphs", { count });
  if (node.kind === "paragraph") {
    size = formatCount(count);
    sizeLabel = t("essay.words", { count });
  }
  const chevron: "chevron-right" | "chevron-down" = folded
    ? "chevron-right"
    : "chevron-down";
  return (
    <ReorderableItem
      id={node.id}
      className="relative flex min-w-0 items-center border-b border-line-row data-[kind=section]:bg-field/45 data-[marked=true]:bg-primary/10 data-[marked=true]:inset-shadow-outline-marked"
      container={node.kind === "section"}
      depth={depth}
      parentId={node.parentId}
      data-kind={node.kind}
      data-marked={marked}
    >
      <ReorderHandle id={node.id} text={label} disabled={busy} />
      {node.kind === "section" && (
        <Button
          variant="item"
          className="min-w-0 flex-1"
          aria-expanded={!folded}
          onClick={fold}
        >
          <Icon name={chevron} tone="primary" />
          <span className="font-heading font-semibold wrap-anywhere">
            {label}
          </span>
        </Button>
      )}
      {node.kind === "paragraph" && (
        <Link
          className="min-h-target min-w-0 flex-1 content-center truncate pe-1 text-sm decoration-line/60 underline-offset-3 hover:underline focus-visible:underline"
          title={label}
          href={paragraphPath(address, { id: node.id })}
        >
          {label}
        </Link>
      )}
      <span className="shrink-0 ps-1 text-sm text-muted tabular-nums">
        <span aria-hidden={true}>{size}</span>
        <span className="sr-only">{sizeLabel}</span>
      </span>
      {marked === true && (
        <span className="sr-only">{t("essay.lastEdited")}</span>
      )}
      <ActionsMenu label={t("essay.actions", { node: label })} disabled={busy}>
        <MenuAction
          icon="chevron-up"
          disabled={up === undefined}
          onSelect={moveUp}
        >
          {t("essay.up")}
        </MenuAction>
        <MenuAction
          icon="chevron-down"
          disabled={down === undefined}
          onSelect={moveDown}
        >
          {t("essay.down")}
        </MenuAction>
        <MenuAction icon="chevron-right" onSelect={moveTo}>
          {t("essay.moveTo")}
        </MenuAction>
        {node.kind === "section" && (
          <>
            <MenuAction icon="pencil" onSelect={rename}>
              {t("essay.rename")}
            </MenuAction>
            <MenuLink
              icon="list-essay"
              href={paragraphPath(address, {
                place: { kind: "inside", id: node.id },
              })}
              onSelect={unfold}
            >
              {t("essay.insertParagraphInside")}
            </MenuLink>
            <MenuAction icon="section" onSelect={addInside}>
              {t("essay.insertSectionInside")}
            </MenuAction>
          </>
        )}
        <MenuLink
          icon="list-essay"
          href={paragraphPath(address, {
            place: { kind: "after", id: node.id },
          })}
        >
          {t("essay.insertAfter")}
        </MenuLink>
        <MenuAction icon="trash" tone="danger" onSelect={removeNode}>
          {t("essay.remove")}
        </MenuAction>
      </ActionsMenu>
    </ReorderableItem>
  );
}

export { EssayNode };
