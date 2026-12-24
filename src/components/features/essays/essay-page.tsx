"use client";

import { type JSX, useRef } from "react";
import { PageWorkspace } from "@/components/base/page-workspace.tsx";
import { ReorderableList } from "@/components/base/reorderable-list.tsx";
import { Heading } from "@/components/base/typography.tsx";
import { EssayNode } from "@/components/features/essays/essay-node.tsx";
import {
  OutlineDock,
  OutlineTotals,
} from "@/components/features/essays/outline-controls.tsx";
import { OutlineDialog } from "@/components/features/essays/outline-dialog.tsx";
import {
  outlineView,
  siblingMove,
} from "@/components/features/essays/outline-view.ts";
import { PassageEmpty } from "@/components/features/passages/passage-heading.tsx";
import { ESSAY_COPY as COPY } from "@/copy/features/essays/essay.ts";
import type { EssayAddress } from "@/domain/features/essays/essay-address.ts";
import type { EssayOutline } from "@/domain/features/essays/essay-outline.ts";
import {
  type Destination,
  type NodeId,
  OUTLINE_CHANGE,
} from "@/domain/features/essays/outline.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import { useOutlineEdit } from "@/hooks/features/essays/use-outline-edit.ts";

function EssayPage({
  address,
  viewer,
  outline,
}: {
  readonly address: EssayAddress;
  readonly viewer: UserId;
  readonly outline: EssayOutline;
}): JSX.Element {
  const sectionRef = useRef<HTMLButtonElement>(null);
  const {
    nodes,
    folded,
    toggle,
    busy,
    problem,
    submit,
    mode,
    open,
    closeDialog,
    restoreDialogFocus,
    restoreFocus,
  } = useOutlineEdit(
    address,
    `essay-folds:${viewer}:${address.essayId}`,
    outline,
    sectionRef,
  );

  function move(id: NodeId, to: Destination): void {
    submit({ kind: "move", id, to });
  }
  function remove(id: NodeId): void {
    submit({ kind: "remove", id });
  }

  function place(
    id: string,
    parentId: string | null,
    before: string | undefined,
  ): void {
    const change = OUTLINE_CHANGE.safeParse({
      kind: "move",
      id,
      to: { parentId, before },
    }).data;
    if (change !== undefined) {
      submit(change);
    }
  }

  function step(id: string, direction: "up" | "down"): void {
    const node = nodes.find((each) => each.id === id);
    if (node !== undefined) {
      const destination = siblingMove(nodes, node, direction);
      if (destination !== undefined) {
        move(node.id, destination);
      }
    }
  }

  function addSection(): void {
    open({ kind: "section" });
  }
  let after = outline.lastEdited;
  if (!nodes.some(({ id }) => id === after)) {
    after = undefined;
  }
  const { rows, words, paragraphs } = outlineView(nodes, folded);
  return (
    <PageWorkspace inset="padded" gap={4}>
      <div className="min-w-0">
        <Heading size="group" className="ms-2 mb-1">
          {COPY.outline}
        </Heading>
        <OutlineTotals
          words={words}
          paragraphs={paragraphs}
          wordGoal={outline.wordGoal}
        />
        {nodes.length === 0 && <PassageEmpty>{COPY.empty}</PassageEmpty>}
        <ReorderableList
          label={COPY.outline}
          className="min-w-0"
          tree={{
            place,
            step,
            busy,
            restoreFocus,
          }}
        >
          {rows.map((row) => (
            <EssayNode
              key={row.node.id}
              row={row}
              preview={outline.previews?.[row.node.id]}
              address={address}
              busy={busy}
              folded={folded.has(row.node.id)}
              marked={row.node.id === after}
              up={siblingMove(nodes, row.node, "up")}
              down={siblingMove(nodes, row.node, "down")}
              onToggle={toggle}
              onMove={move}
              onOpenDialog={open}
              onRemove={remove}
            />
          ))}
        </ReorderableList>
      </div>
      <OutlineDock
        address={address}
        nodes={nodes}
        after={after}
        sectionRef={sectionRef}
        busy={busy}
        onAddSection={addSection}
      />
      {mode !== undefined && (
        <OutlineDialog
          mode={mode}
          nodes={nodes}
          busy={busy}
          problem={problem}
          onSave={submit}
          onClose={closeDialog}
          finalFocus={restoreDialogFocus}
        />
      )}
    </PageWorkspace>
  );
}

export { EssayPage };
