"use client";

import Link from "next/link";
import { type JSX, useCallback } from "react";
import {
  ActionsMenu,
  MenuAction,
  MenuLink,
} from "@/client/shared/ui/actions-menu.tsx";
import { Button } from "@/client/shared/ui/button.tsx";
import {
  ReorderableItem,
  ReorderHandle,
} from "@/client/shared/ui/placement.tsx";
import type { EssayAddress } from "@/shared/contracts/essays/essay-address.ts";
import {
  type Destination,
  type NodeId,
  nodeLabel,
} from "@/shared/domain/essays/outline.ts";
import { ESSAY_COPY as COPY } from "@/shared/presentation/copy/essay.ts";
import { paragraphPath } from "@/shared/presentation/essays/paragraph.ts";
import { Icon } from "@/shared/presentation/ui/icon.tsx";
import type { OutlineDialogMode, OutlineRow } from "./outline-view.ts";

function EssayNode({
  row,
  preview,
  address,
  folded,
  marked,
  busy,
  up,
  down,
  toggle,
  move,
  open,
  remove,
}: {
  readonly row: OutlineRow;
  readonly preview: string | undefined;
  readonly address: EssayAddress;
  readonly folded: boolean;
  readonly marked: boolean;
  readonly busy: boolean;
  readonly up: Destination | undefined;
  readonly down: Destination | undefined;
  readonly toggle: (id: NodeId) => void;
  readonly move: (id: NodeId, to: Destination) => void;
  readonly open: (mode: OutlineDialogMode) => void;
  readonly remove: (id: NodeId) => void;
}): JSX.Element {
  const { node, depth, count } = row;
  const label = preview ?? nodeLabel(node);
  const fold = useCallback((): void => {
    toggle(node.id);
  }, [node.id, toggle]);
  const moveUp = useCallback((): void => {
    if (up !== undefined) {
      move(node.id, up);
    }
  }, [move, node.id, up]);
  const moveDown = useCallback((): void => {
    if (down !== undefined) {
      move(node.id, down);
    }
  }, [down, move, node.id]);
  const moveTo = useCallback((): void => {
    open({ kind: "move", node });
  }, [node, open]);
  const rename = useCallback((): void => {
    open({ kind: "rename", node });
  }, [node, open]);
  const unfold = useCallback((): void => {
    if (folded) {
      toggle(node.id);
    }
  }, [folded, node.id, toggle]);
  const addInside = useCallback((): void => {
    open({ kind: "section", inside: node.id });
  }, [node.id, open]);
  const removeNode = useCallback((): void => {
    remove(node.id);
  }, [node.id, remove]);
  let size = COPY.sectionCount(count);
  let sizeLabel = COPY.paragraphs(count);
  if (node.kind === "paragraph") {
    size = COPY.wordCount(count);
    sizeLabel = COPY.words(count);
  }
  let chevron: "chevron-right" | "chevron-down" = "chevron-right";
  if (!folded) {
    chevron = "chevron-down";
  }
  return (
    <ReorderableItem
      id={node.id}
      className="relative flex min-w-0 items-center border-line/35 border-b data-[marked=true]:inset-shadow-outline-marked data-[kind=section]:bg-field/45 data-[marked=true]:bg-primary/10"
      data-outline-node={node.id}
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
          className="min-w-0 flex-1 font-heading font-semibold"
          aria-expanded={!folded}
          onClick={fold}
        >
          <Icon className="shrink-0 text-primary" name={chevron} />
          <span className="wrap-anywhere">{label}</span>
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
      <span className="shrink-0 ps-1 text-muted text-sm tabular-nums">
        <span aria-hidden={true}>{size}</span>
        <span className="sr-only">{sizeLabel}</span>
      </span>
      {marked === true && <span className="sr-only">{COPY.lastEdited}</span>}
      <ActionsMenu label={COPY.actions(label)} disabled={busy}>
        <MenuAction
          icon="chevron-up"
          disabled={up === undefined}
          onSelect={moveUp}
        >
          {COPY.up}
        </MenuAction>
        <MenuAction
          icon="chevron-down"
          disabled={down === undefined}
          onSelect={moveDown}
        >
          {COPY.down}
        </MenuAction>
        <MenuAction icon="chevron-right" onSelect={moveTo}>
          {COPY.moveTo}
        </MenuAction>
        {node.kind === "section" && (
          <>
            <MenuAction icon="pencil" onSelect={rename}>
              {COPY.rename}
            </MenuAction>
            <MenuLink
              icon="list-essay"
              href={paragraphPath(address, { inside: node.id })}
              onSelect={unfold}
            >
              {COPY.insertParagraphInside}
            </MenuLink>
            <MenuAction icon="section" onSelect={addInside}>
              {COPY.insertSectionInside}
            </MenuAction>
          </>
        )}
        <MenuLink
          icon="list-essay"
          href={paragraphPath(address, { after: node.id })}
        >
          {COPY.insertAfter}
        </MenuLink>
        <MenuAction icon="trash" tone="danger" onSelect={removeNode}>
          {COPY.remove}
        </MenuAction>
      </ActionsMenu>
    </ReorderableItem>
  );
}

export { EssayNode };
