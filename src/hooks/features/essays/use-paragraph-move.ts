import { unstable_rethrow } from "next/navigation";
import { type RefObject, useCallback, useRef, useState } from "react";
import { changeOutlineAction } from "@/actions/features/essays/essay-actions.ts";
import { outlineProblem } from "@/components/features/essays/outline-view.ts";
import { ESSAY_COPY as COPY } from "@/copy/features/essays/essay.ts";
import type { EssayAddress } from "@/domain/features/essays/essay-address.ts";
import type { OutlineChange } from "@/domain/features/essays/outline.ts";
import type { ParagraphDraft } from "@/hooks/features/essays/use-paragraph-draft.ts";
import { useNextFocus } from "@/hooks/shared/use-next-focus.ts";
import type { useNotification } from "@/hooks/shared/use-notification.ts";

interface ParagraphMove {
  readonly moveRef: RefObject<HTMLButtonElement | null>;
  readonly openMove: () => void;
  readonly moving: boolean;
  readonly moveProblem: string | undefined;
  readonly closeMove: () => void;
  readonly restoreMoveFocus: () => boolean;
  readonly submitMove: (change: OutlineChange) => void;
}

function useParagraphMove(
  address: EssayAddress,
  show: ReturnType<typeof useNotification>,
  { busy, startSave }: Pick<ParagraphDraft, "busy" | "startSave">,
): ParagraphMove {
  const [moving, setMoving] = useState(false);
  const [moveProblem, setMoveProblem] = useState<string>();
  const moveRef = useRef<HTMLButtonElement>(null);
  // The Move button is disabled until the move ends, so focus returns then.
  const focusNext = useNextFocus(!busy);
  function openMove(): void {
    setMoveProblem(undefined);
    setMoving(true);
  }
  function closeMove(): void {
    setMoving(false);
  }
  const restoreMoveFocus = useCallback((): boolean => {
    moveRef.current?.focus();
    return false;
  }, []);
  // Moving keeps the draft: the action's answer brings the page with the new
  // section and place, and any unsaved text stays in the field.
  function submitMove(change: OutlineChange): void {
    if (busy) {
      return;
    }
    setMoveProblem(undefined);
    show(undefined);
    startSave(async () => {
      let result: Awaited<ReturnType<typeof changeOutlineAction>>;
      try {
        result = await changeOutlineAction({ ...address, change });
      } catch (error) {
        unstable_rethrow(error);
        setMoveProblem(COPY.failed);
        return;
      }
      if (result.kind !== "saved") {
        setMoveProblem(outlineProblem(result));
        return;
      }
      focusNext(() => moveRef.current);
      setMoving(false);
      show(COPY.moved);
    });
  }

  return {
    moveRef,
    openMove,
    moving,
    moveProblem,
    closeMove,
    restoreMoveFocus,
    submitMove,
  };
}

export { useParagraphMove };
