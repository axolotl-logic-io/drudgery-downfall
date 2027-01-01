import { useTranslations } from "next-intl";
import { type RefObject, useOptimistic, useRef, useState } from "react";
import { changeOutlineAction } from "@/actions/features/essays/essay-actions.ts";
import type { EssayAddress } from "@/domain/features/essays/essay-address.ts";
import type { EssayOutline, SavedOutline } from "@/domain/features/essays/essay-outline.ts";
import type {
  Destination,
  NodeId,
  OutlineChange,
  OutlineNode,
} from "@/domain/features/essays/outline.ts";
import { reportAsyncEventFailure } from "@/web/base/async-event.ts";
import { reorderHandle } from "@/web/base/use-reorder-focus.ts";
import {
  foldsShowing,
  movePreview,
  type OutlineDialogMode,
} from "@/web/features/essays/outline-view.ts";
import { useOutlineFolds } from "@/web/features/essays/use-outline-folds.ts";
import { type ActionNotice, useAction } from "@/web/shared/use-action.ts";
import { useNextFocus } from "@/web/shared/use-next-focus.ts";
import { usePanelLocation } from "@/web/shared/use-panel-location.ts";

const CHANGE_NOTICES = {
  add: "essay.sectionAdded",
  rename: "essay.sectionRenamed",
} as const;

function changedParent(change: OutlineChange): NodeId | null | undefined {
  if (change.kind === "move") {
    return change.to.parentId;
  }
  if (change.kind === "add" && change.place.kind === "inside") {
    return change.place.id;
  }
  return undefined;
}

interface OutlineEdit {
  readonly nodes: readonly OutlineNode[];
  readonly folded: ReadonlySet<string>;
  readonly toggle: (id: NodeId) => void;
  readonly busy: boolean;
  /** What a screen reader says about the last move, which others can see. */
  readonly announcement: string;
  readonly submit: (change: OutlineChange) => void;
  readonly mode: OutlineDialogMode | undefined;
  readonly open: (dialog: OutlineDialogMode) => void;
  readonly closeDialog: () => void;
  readonly restoreDialogFocus: () => undefined;
  readonly listRef: RefObject<HTMLUListElement | null>;
}

function useOutlineEdit(
  address: EssayAddress,
  foldsKey: string,
  outline: EssayOutline,
  sectionRef: RefObject<HTMLButtonElement | null>,
): OutlineEdit {
  const t = useTranslations();
  const location = usePanelLocation();
  const { busy: saving, run } = useAction(t("essay.failed"));
  const { folds, toggle, openTo } = useOutlineFolds(foldsKey);
  const [mode, setMode] = useState<OutlineDialogMode>();
  const [announcement, setAnnouncement] = useState("");
  const returnFocusRef = useRef<HTMLElement | null>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const [movePreviewState, preview] = useOptimistic<
    { location: string; id: NodeId; to: Destination } | undefined
  >(undefined);
  let { nodes } = outline;
  let folded = folds;
  const isPreviewingMove = movePreviewState?.location === location;
  if (isPreviewingMove) {
    const { id, to } = movePreviewState;
    folded = foldsShowing(folded, nodes, to.parentId);
    nodes = movePreview(nodes, id, to);
  }
  const busy = saving || isPreviewingMove;
  const focusNext = useNextFocus(!busy && mode === undefined);

  function focusHandle(id: NodeId): void {
    focusNext(() => reorderHandle(listRef.current, id));
  }

  function open(dialog: OutlineDialogMode): void {
    const active = document.activeElement;
    returnFocusRef.current = null;
    if (active instanceof HTMLElement) {
      returnFocusRef.current = active;
    }
    setMode(dialog);
  }

  function noticeOf(change: OutlineChange, { undo }: SavedOutline): ActionNotice | undefined {
    if (undo !== undefined) {
      return {
        message: t("essay.removed"),
        focus: true,
        undo: (): Promise<boolean> =>
          run(() => changeOutlineAction({ ...address, change: { kind: "undo", ...undo } }), {
            onSaved: (): void => {
              focusHandle(undo.id);
            },
            notice: t("essay.restored"),
          }),
      };
    }
    if (change.kind === "remove" || change.kind === "undo" || change.kind === "move") {
      return undefined;
    }
    return { message: t(CHANGE_NOTICES[change.kind]) };
  }
  async function save(change: OutlineChange): Promise<void> {
    setAnnouncement("");
    await run(() => changeOutlineAction({ ...address, change }), {
      show: () => {
        if (change.kind === "move") {
          preview({ location, id: change.id, to: change.to });
        }
      },
      onSaved: () => {
        const parent = changedParent(change);
        if (parent !== undefined) {
          openTo(outline.nodes, parent);
        }
        setMode(undefined);
        if (change.kind === "move") {
          setAnnouncement(t("essay.moved"));
        }
      },
      notice: (saved: SavedOutline): ActionNotice | undefined => noticeOf(change, saved),
    });
    if (change.kind === "move") {
      focusHandle(change.id);
    }
  }
  function submit(change: OutlineChange): void {
    if (!busy) {
      reportAsyncEventFailure(save(change));
    }
  }

  function closeDialog(): void {
    setMode(undefined);
  }
  function restoreDialogFocus(): undefined {
    const target = returnFocusRef.current;
    if (target?.isConnected === true) {
      target.focus();
    } else {
      sectionRef.current?.focus();
    }
  }

  return {
    nodes,
    folded,
    toggle,
    busy,
    announcement,
    submit,
    mode,
    open,
    closeDialog,
    restoreDialogFocus,
    listRef,
  };
}

export { useOutlineEdit };
