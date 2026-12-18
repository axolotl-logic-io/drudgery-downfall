"use client";

import Link from "next/link";
import {
  type JSX,
  type RefObject,
  useCallback,
  useOptimistic,
  useRef,
  useState,
} from "react";
import { changeOutlineAction } from "@/actions/essays/essay-actions.ts";
import {
  ActionsMenu,
  MenuAction,
  MenuLink,
} from "@/client/shared/ui/actions-menu.tsx";
import { Button } from "@/client/shared/ui/button.tsx";
import {
  ReorderableItem,
  ReorderableList,
  ReorderHandle,
} from "@/client/shared/ui/placement.tsx";
import { useNotification } from "@/client/shared/ui/use-notification.ts";
import { useGrimoireAction } from "@/client/shared/use-grimoire-action.ts";
import { useHydrated } from "@/client/shared/use-hydrated.ts";
import type { EssayAddress } from "@/shared/contracts/essays/essay-address.ts";
import type {
  EssayOutline,
  OutlineResult,
} from "@/shared/contracts/essays/essay-outline.ts";
import type { GrimoireActionResult } from "@/shared/contracts/grimoire-action.ts";
import {
  type Destination,
  NODE_ID,
  type NodeId,
  nodeLabel,
  OUTLINE_CHANGE,
  type OutlineChange,
  type OutlineNode,
} from "@/shared/domain/essays/outline.ts";
import type { UserId } from "@/shared/domain/ids.ts";
import { ESSAY_COPY as COPY } from "@/shared/presentation/copy/essay.ts";
import { EssayGoalProgress } from "@/shared/presentation/essays/essay-goal-progress.tsx";
import { paragraphPath } from "@/shared/presentation/essays/paragraph.ts";
import { PassageEmpty } from "@/shared/presentation/passages/passage-heading.tsx";
import { Icon } from "@/shared/presentation/ui/icon.tsx";
import { PageWorkspace } from "@/shared/presentation/ui/page-workspace.tsx";
import { EssayDock } from "./essay-dock.tsx";
import { OutlineDialog } from "./outline-dialog.tsx";
import {
  movePreview,
  OUTLINE_PROBLEMS,
  type OutlineDialogMode,
  type OutlineRow,
  outlineView,
  siblingMove,
} from "./outline-view.ts";

type SavedOutline = Extract<OutlineResult, { kind: "saved" }>;

async function editOutline(
  request: EssayAddress & { readonly change: OutlineChange },
): Promise<GrimoireActionResult<SavedOutline>> {
  const result = await changeOutlineAction(request);
  if (result.kind === "saved") {
    return result;
  }
  return { kind: "problem", text: OUTLINE_PROBLEMS[result.kind] };
}

const NO_FOLDS: ReadonlySet<string> = new Set<string>();

function readFolds(key: string, hydrated: boolean): ReadonlySet<string> {
  if (!hydrated) {
    return NO_FOLDS;
  }
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(key) ?? "[]");
    return new Set(NODE_ID.array().safeParse(saved).data ?? []);
  } catch {
    return NO_FOLDS;
  }
}

function saveFolds(key: string, folds: ReadonlySet<string>): void {
  try {
    localStorage.setItem(key, JSON.stringify([...folds]));
  } catch {
    // Folding still works in this tab when browser storage is unavailable.
  }
}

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
          className="min-h-(--target-size) min-w-0 flex-1 content-center truncate pe-1 text-sm decoration-line/60 underline-offset-3 hover:underline focus-visible:underline"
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

function OutlineTotals({
  words,
  paragraphs,
  wordGoal,
}: {
  readonly words: number;
  readonly paragraphs: number;
  readonly wordGoal: number | null;
}): JSX.Element {
  let totals: JSX.Element = (
    <p className="text-muted text-sm tabular-nums">
      {COPY.summary(words, paragraphs)}
    </p>
  );
  let layout = "flex flex-wrap items-baseline justify-between gap-x-3";
  if (wordGoal !== null) {
    layout = "grid gap-1";
    totals = (
      <EssayGoalProgress
        words={words}
        paragraphs={paragraphs}
        wordGoal={wordGoal}
      />
    );
  }
  return (
    <div className={`border-line/55 border-y bg-surface p-2 ${layout}`}>
      <p className="font-heading font-semibold text-sm">{COPY.essayTotal}</p>
      {totals}
    </div>
  );
}

function OutlineDock({
  address,
  nodes,
  after,
  sectionRef,
  busy,
  addSection,
}: {
  readonly address: EssayAddress;
  readonly nodes: readonly OutlineNode[];
  readonly after: NodeId | undefined;
  readonly sectionRef: RefObject<HTMLButtonElement | null>;
  readonly busy: boolean;
  readonly addSection: () => void;
}): JSX.Element {
  const first = nodes.find(({ kind }) => kind === "paragraph");
  let writeTo = paragraphPath(address, {});
  if (first !== undefined) {
    writeTo = paragraphPath(address, { id: after ?? first.id });
  }
  return (
    <EssayDock label={COPY.dock}>
      <Button asChild={true} size="sm">
        <Link href={writeTo}>
          <Icon name="pencil" />
          {COPY.write}
        </Link>
      </Button>
      <Button asChild={true} size="sm" variant="link">
        <Link href={paragraphPath(address, {})}>
          <Icon name="list-essay" />
          {COPY.paragraph}
        </Link>
      </Button>
      <Button
        ref={sectionRef}
        size="sm"
        variant="secondary"
        disabled={busy}
        onClick={addSection}
        icon="section"
      >
        {COPY.section}
      </Button>
    </EssayDock>
  );
}

function EssayPage({
  address,
  viewer,
  outline,
}: {
  readonly address: EssayAddress;
  readonly viewer: UserId;
  readonly outline: EssayOutline;
}): JSX.Element {
  const {
    visit,
    busy: pending,
    problem = "",
    clearProblem,
    run,
    start,
  } = useGrimoireAction(editOutline, COPY.failed);
  const show = useNotification();
  const [mode, setMode] = useState<OutlineDialogMode>();
  const [folds, setFolds] = useState<ReadonlySet<string> | undefined>(
    undefined,
  );
  const hydrated = useHydrated();
  const foldedKey = `essay-folds:${viewer}:${address.essayId}`;
  const sectionRef = useRef<HTMLButtonElement>(null);
  const returnFocusRef = useRef<HTMLElement | null>(null);
  const focusHandleRef = useRef<
    { visit: typeof visit; id: NodeId } | undefined
  >(undefined);

  const savedFolds = folds ?? readFolds(foldedKey, hydrated);
  const [movePreviewState, preview] = useOptimistic<
    { visit: typeof visit; id: NodeId; to: Destination } | undefined
  >(undefined);
  let { nodes } = outline;
  let folded = savedFolds;
  const moving = movePreviewState?.visit === visit;
  if (moving) {
    const { id, to } = movePreviewState;
    folded = foldsShowing(folded, nodes, to.parentId);
    nodes = movePreview(nodes, id, to);
  }
  const busy = pending || moving;

  const toggle = useCallback(
    (id: NodeId): void => {
      const next = new Set(savedFolds);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      setFolds(next);
      saveFolds(foldedKey, next);
    },
    [savedFolds, foldedKey],
  );

  const open = useCallback(
    (dialog: OutlineDialogMode): void => {
      const active = document.activeElement;
      returnFocusRef.current = null;
      if (active instanceof HTMLElement) {
        returnFocusRef.current = active;
      }
      clearProblem();
      setMode(dialog);
    },
    [clearProblem],
  );

  const reportProblem = useCallback(
    (message: string): void => {
      show(message, { error: true });
    },
    [show],
  );
  const restore = useCallback(
    (undo: NonNullable<SavedOutline["undo"]>): Promise<boolean> =>
      run(
        { ...address, change: { kind: "undo", ...undo } },
        {
          keep: (): void => {
            focusHandleRef.current = { visit, id: undo.id };
            show(COPY.restored);
          },
          formProblem: reportProblem,
        },
      ),
    [address, reportProblem, run, show, visit],
  );
  const submit = useCallback(
    (change: OutlineChange): void => {
      if (busy) {
        return;
      }
      show(undefined);
      start(
        { ...address, change },
        {
          ...(mode === undefined && { formProblem: reportProblem }),
          show: (): void => {
            if (change.kind === "move") {
              focusHandleRef.current = { visit, id: change.id };
              preview({ visit, id: change.id, to: change.to });
            }
          },
          keep: ({ undo }: SavedOutline): void => {
            let parent: NodeId | null | undefined;
            if (change.kind === "move") {
              parent = change.to.parentId;
            } else if (change.kind === "add") {
              parent = change.inside;
            }
            if (parent !== undefined) {
              const opened = foldsShowing(savedFolds, outline.nodes, parent);
              setFolds(opened);
              saveFolds(foldedKey, opened);
            }
            setMode(undefined);
            if (undo !== undefined) {
              show(COPY.removed, {
                action: {
                  label: COPY.undo,
                  run: (): Promise<boolean> => restore(undo),
                },
                focus: true,
              });
            } else if (change.kind === "move") {
              show(COPY.moved);
            }
          },
        },
      );
    },
    [
      address,
      busy,
      foldedKey,
      mode,
      outline.nodes,
      preview,
      reportProblem,
      restore,
      savedFolds,
      show,
      start,
      visit,
    ],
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

  function restoreFocus(): string | undefined {
    if (mode !== undefined) {
      return undefined;
    }
    const { current } = focusHandleRef;
    if (!busy) {
      focusHandleRef.current = undefined;
    }
    if (current?.visit === visit) {
      return current.id;
    }
    return undefined;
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

  const addSection = useCallback((): void => {
    open({ kind: "section" });
  }, [open]);
  const closeDialog = useCallback((): void => {
    setMode(undefined);
  }, []);
  const restoreDialogFocus = useCallback(
    (event: Event): void => {
      event.preventDefault();
      if (focusHandleRef.current?.visit !== visit) {
        const target = returnFocusRef.current;
        if (target?.isConnected === true) {
          target.focus();
        } else {
          sectionRef.current?.focus();
        }
      }
    },
    [visit],
  );
  let after = outline.lastEdited;
  if (!nodes.some(({ id }) => id === after)) {
    after = undefined;
  }
  const { rows, words, paragraphs } = outlineView(nodes, folded);
  return (
    <PageWorkspace
      inset="quest"
      flow="flex flex-col gap-4"
      className="list-page"
    >
      <div className="min-w-0">
        <h2 className="ps-2 pb-1 font-semibold text-muted text-sm">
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

// The folds with a section and every section around it open.
function foldsShowing(
  folded: ReadonlySet<string>,
  nodes: readonly OutlineNode[],
  parentId: NodeId | null,
): ReadonlySet<string> {
  const next = new Set(folded);
  const byId = new Map(nodes.map((node) => [node.id, node]));
  for (
    let parent = parentId;
    parent !== null;
    parent = byId.get(parent)?.parentId ?? null
  ) {
    next.delete(parent);
  }
  return next;
}

export { EssayPage };
