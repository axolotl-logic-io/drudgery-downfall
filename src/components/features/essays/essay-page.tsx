"use client";

import { useTranslations } from "next-intl";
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
import { outlineView } from "@/components/features/essays/outline-view.ts";
import { PassageEmpty } from "@/components/features/passages/passage-heading.tsx";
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
  const t = useTranslations();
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
    listRef,
  } = useOutlineEdit(
    address,
    `essay-folds:${viewer}:${address.essayId}`,
    outline,
    sectionRef,
  );
  const { rows, words, paragraphs } = outlineView(nodes, folded);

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
    submit(
      OUTLINE_CHANGE.parse({ kind: "move", id, to: { parentId, before } }),
    );
  }

  function step(id: string, direction: "up" | "down"): void {
    const row = rows.find(({ node }) => node.id === id);
    const destination = row?.[direction];
    if (row !== undefined && destination !== undefined) {
      move(row.node.id, destination);
    }
  }

  function addSection(): void {
    open({ kind: "section", place: { kind: "end" } });
  }
  let after = outline.lastEdited;
  if (!nodes.some(({ id }) => id === after)) {
    after = undefined;
  }
  return (
    <PageWorkspace inset="padded" gap={4}>
      <div className="min-w-0">
        <Heading size="group" className="ms-2 mb-1">
          {t("essay.outline")}
        </Heading>
        <OutlineTotals
          words={words}
          paragraphs={paragraphs}
          wordGoal={outline.wordGoal}
        />
        {nodes.length === 0 && (
          <PassageEmpty>
            {t("essay.empty", {
              paragraph: t("essay.paragraph"),
              section: t("essay.section"),
            })}
          </PassageEmpty>
        )}
        <ReorderableList
          ref={listRef}
          label={t("essay.outline")}
          className="min-w-0"
          tree={{ place, step, busy }}
        >
          {rows.map((row) => (
            <EssayNode
              key={row.node.id}
              row={row}
              preview={outline.previews[row.node.id]}
              address={address}
              busy={busy}
              folded={folded.has(row.node.id)}
              marked={row.node.id === after}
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
