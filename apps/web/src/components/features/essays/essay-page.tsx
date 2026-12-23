"use client";

import { type JSX, useCallback, useRef } from "react";
import { PageWorkspace } from "@/components/base/page-workspace.tsx";
import { ReorderableList } from "@/components/base/reorderable-list.tsx";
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
import { EssayNode } from "./essay-node.tsx";
import { OutlineDock, OutlineTotals } from "./outline-controls.tsx";
import { OutlineDialog } from "./outline-dialog.tsx";
import { outlineView, siblingMove } from "./outline-view.ts";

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

  const move = useCallback(
    (id: NodeId, to: Destination): void => {
      submit({ kind: "move", id, to });
    },
    [submit],
  );
  const remove = useCallback(
    (id: NodeId): void => {
      submit({ kind: "remove", id });
    },
    [submit],
  );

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

  const addSection = useCallback((): void => {
    open({ kind: "section" });
  }, [open]);
  let after = outline.lastEdited;
  if (!nodes.some(({ id }) => id === after)) {
    after = undefined;
  }
  const { rows, words, paragraphs } = outlineView(nodes, folded);
  return (
    <PageWorkspace inset="quest" gap={4} className="list-page">
      <div className="min-w-0">
        <h2 className="ps-2 pb-1 text-sm font-semibold text-muted">
          {COPY.outline}
        </h2>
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
              toggle={toggle}
              move={move}
              open={open}
              remove={remove}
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
        addSection={addSection}
      />
      {mode !== undefined && (
        <OutlineDialog
          mode={mode}
          nodes={nodes}
          busy={busy}
          problem={problem}
          submit={submit}
          close={closeDialog}
          restoreFocus={restoreDialogFocus}
        />
      )}
    </PageWorkspace>
  );
}

export { EssayPage };
