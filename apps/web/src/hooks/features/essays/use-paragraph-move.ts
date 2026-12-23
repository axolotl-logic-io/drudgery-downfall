import {
  type RefObject,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import { changeOutlineAction } from "@/actions/features/essays/essay-actions.ts";
import { OUTLINE_PROBLEMS } from "@/components/features/essays/outline-view.ts";
import { ESSAY_COPY as COPY } from "@/copy/features/essays/essay.ts";
import type { EssayAddress } from "@/domain/features/essays/essay-address.ts";
import type { OutlineChange } from "@/domain/features/essays/outline.ts";
import type { ParagraphDraft } from "@/hooks/features/essays/use-paragraph-draft.ts";
import type { useNotification } from "@/hooks/shared/use-notification.ts";

interface ParagraphMove {
  readonly moveRef: RefObject<HTMLButtonElement | null>;
  readonly openMove: () => void;
  readonly moving: boolean;
  readonly moveProblem: string;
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
  const [moveProblem, setMoveProblem] = useState("");
  const moveRef = useRef<HTMLButtonElement>(null);
  // The Move button is disabled until the move ends, so focus returns then.
  const refocusMoveRef = useRef(false);
  useEffect(() => {
    if (!busy && refocusMoveRef.current) {
      refocusMoveRef.current = false;
      moveRef.current?.focus();
    }
  }, [busy]);
  const openMove = useCallback((): void => {
    setMoveProblem("");
    setMoving(true);
  }, []);
  const closeMove = useCallback((): void => {
    setMoving(false);
  }, []);
  const restoreMoveFocus = useCallback((): boolean => {
    moveRef.current?.focus();
    return false;
  }, []);
  // Moving keeps the draft: the action's answer brings the page with the new
  // section and place, and any unsaved text stays in the field.
  const submitMove = useCallback(
    (change: OutlineChange): void => {
      if (busy) {
        return;
      }
      setMoveProblem("");
      show(undefined);
      startSave(async () => {
        let result: Awaited<ReturnType<typeof changeOutlineAction>>;
        try {
          result = await changeOutlineAction({ ...address, change });
        } catch {
          setMoveProblem(COPY.failed);
          return;
        }
        if (result.kind !== "saved") {
          setMoveProblem(OUTLINE_PROBLEMS[result.kind]);
          return;
        }
        refocusMoveRef.current = true;
        setMoving(false);
        show(COPY.moved);
      });
    },
    [address, busy, show, startSave],
  );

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
