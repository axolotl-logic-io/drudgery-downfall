import { useTranslations } from "next-intl";
import { type RefObject, useRef, useState } from "react";
import { changeOutlineAction } from "@/actions/features/essays/essay-actions.ts";
import type { EssayAddress } from "@/domain/features/essays/essay-address.ts";
import type { OutlineChange } from "@/domain/features/essays/outline.ts";
import { useAction } from "@/web/shared/use-action.ts";
import { useNextFocus } from "@/web/shared/use-next-focus.ts";

interface ParagraphMove {
  readonly moveRef: RefObject<HTMLButtonElement | null>;
  readonly openMove: () => void;
  readonly moving: boolean;
  readonly moveBusy: boolean;
  /** What a screen reader says about the last move. The section's heading shows it to others. */
  readonly moveAnnouncement: string;
  readonly closeMove: () => void;
  readonly restoreMoveFocus: () => undefined;
  readonly submitMove: (change: OutlineChange) => void;
}

function useParagraphMove(address: EssayAddress, isSaving: boolean): ParagraphMove {
  const t = useTranslations();
  const [moving, setMoving] = useState(false);
  const [moveAnnouncement, setMoveAnnouncement] = useState("");
  const { busy: moveBusy, start } = useAction(t("essay.failed"));
  const busy = isSaving || moveBusy;
  const moveRef = useRef<HTMLButtonElement>(null);
  const focusNext = useNextFocus(!busy);
  function openMove(): void {
    setMoving(true);
  }
  function closeMove(): void {
    setMoving(false);
  }
  function restoreMoveFocus(): undefined {
    moveRef.current?.focus();
  }
  function submitMove(change: OutlineChange): void {
    if (busy) {
      return;
    }
    setMoveAnnouncement("");
    start(() => changeOutlineAction({ ...address, change }), {
      onSaved: () => {
        focusNext(() => moveRef.current);
        setMoving(false);
        setMoveAnnouncement(t("essay.moved"));
      },
    });
  }

  return {
    moveRef,
    openMove,
    moving,
    moveBusy,
    moveAnnouncement,
    closeMove,
    restoreMoveFocus,
    submitMove,
  };
}

export { useParagraphMove };
