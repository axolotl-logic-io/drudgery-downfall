import {
  type RefObject,
  useCallback,
  useOptimistic,
  useRef,
  useState,
} from "react";
import { changeOutlineAction } from "@/actions/features/essays/essay-actions.ts";
import {
  foldsShowing,
  movePreview,
  type OutlineDialogMode,
  outlineProblem,
} from "@/components/features/essays/outline-view.ts";
import { ESSAY_COPY as COPY } from "@/copy/features/essays/essay.ts";
import type { EssayAddress } from "@/domain/features/essays/essay-address.ts";
import type {
  EssayOutline,
  OutlineResult,
} from "@/domain/features/essays/essay-outline.ts";
import type {
  Destination,
  NodeId,
  OutlineChange,
  OutlineNode,
} from "@/domain/features/essays/outline.ts";
import type { ActionResult } from "@/domain/shared/action-result.ts";
import { useOutlineFolds } from "@/hooks/features/essays/use-outline-folds.ts";
import { useGrimoireAction } from "@/hooks/features/grimoires/use-grimoire-action.ts";
import { useNotification } from "@/hooks/shared/use-notification.ts";

type SavedOutline = Extract<OutlineResult, { kind: "saved" }>;

const CHANGE_NOTICES: Readonly<
  Record<Exclude<OutlineChange["kind"], "remove" | "undo">, string>
> = {
  add: COPY.sectionAdded,
  rename: COPY.sectionRenamed,
  move: COPY.moved,
};

async function editOutline(
  request: EssayAddress & { readonly change: OutlineChange },
): Promise<ActionResult<SavedOutline>> {
  const result = await changeOutlineAction(request);
  if (result.kind === "saved") {
    return result;
  }
  return { kind: "problem", text: outlineProblem(result) };
}

// The section that a change puts something in, or undefined when the change
// leaves every node where it is.
function changedParent(change: OutlineChange): NodeId | null | undefined {
  if (change.kind === "move") {
    return change.to.parentId;
  }
  if (change.kind === "add") {
    return change.inside;
  }
  return undefined;
}

interface OutlineEdit {
  // The outline as it shows, with a move in place while the server saves it.
  readonly nodes: readonly OutlineNode[];
  readonly folded: ReadonlySet<string>;
  readonly toggle: (id: NodeId) => void;
  readonly busy: boolean;
  readonly problem: string | undefined;
  readonly submit: (change: OutlineChange) => void;
  readonly mode: OutlineDialogMode | undefined;
  readonly open: (dialog: OutlineDialogMode) => void;
  readonly closeDialog: () => void;
  readonly restoreDialogFocus: () => boolean;
  // The node whose handle takes the focus after a move or an undo.
  readonly restoreFocus: () => string | undefined;
}

// The outline's changes, and the dialog that makes them. sectionRef is the
// button that takes the focus when the dialog's own opener has gone.
function useOutlineEdit(
  address: EssayAddress,
  foldsKey: string,
  outline: EssayOutline,
  sectionRef: RefObject<HTMLButtonElement | null>,
): OutlineEdit {
  const {
    visit,
    busy: saving,
    problem,
    clearProblem,
    run,
    start,
  } = useGrimoireAction(editOutline, COPY.failed);
  const show = useNotification();
  const { folds, toggle, openTo } = useOutlineFolds(foldsKey);
  const [mode, setMode] = useState<OutlineDialogMode>();
  const returnFocusRef = useRef<HTMLElement | null>(null);
  const focusHandleRef = useRef<
    { visit: typeof visit; id: NodeId } | undefined
  >(undefined);
  const [movePreviewState, preview] = useOptimistic<
    { visit: typeof visit; id: NodeId; to: Destination } | undefined
  >(undefined);
  let { nodes } = outline;
  let folded = folds;
  const isPreviewingMove = movePreviewState?.visit === visit;
  if (isPreviewingMove) {
    const { id, to } = movePreviewState;
    folded = foldsShowing(folded, nodes, to.parentId);
    nodes = movePreview(nodes, id, to);
  }
  const busy = saving || isPreviewingMove;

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
  function submit(change: OutlineChange): void {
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
          const parent = changedParent(change);
          if (parent !== undefined) {
            openTo(outline.nodes, parent);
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
          } else if (change.kind !== "remove" && change.kind !== "undo") {
            show(CHANGE_NOTICES[change.kind]);
          }
        },
      },
    );
  }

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

  function closeDialog(): void {
    setMode(undefined);
  }
  const restoreDialogFocus = useCallback((): boolean => {
    if (focusHandleRef.current?.visit !== visit) {
      const target = returnFocusRef.current;
      if (target?.isConnected === true) {
        target.focus();
      } else {
        sectionRef.current?.focus();
      }
    }
    return false;
  }, [sectionRef, visit]);

  return {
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
  };
}

export { useOutlineEdit };
