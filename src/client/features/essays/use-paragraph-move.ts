import { useTranslations } from "next-intl";
import { type RefObject, useRef, useState } from "react";
import { changeOutlineAction } from "@/actions/features/essays/essay-actions.ts";
import type { ParagraphDraft } from "@/client/features/essays/use-paragraph-draft.ts";
import { attempt } from "@/client/shared/attempt.ts";
import { useNextFocus } from "@/client/shared/use-next-focus.ts";
import {
  useActionStart,
  type useNotification,
} from "@/client/shared/use-notification.ts";
import type { EssayAddress } from "@/domain/features/essays/essay-address.ts";
import type { OutlineChange } from "@/domain/features/essays/outline.ts";

interface ParagraphMove {
  readonly moveRef: RefObject<HTMLButtonElement | null>;
  readonly openMove: () => void;
  readonly moving: boolean;
  readonly moveProblem: string | undefined;
  readonly closeMove: () => void;
  readonly restoreMoveFocus: () => undefined;
  readonly submitMove: (change: OutlineChange) => void;
}

function useParagraphMove(
  address: EssayAddress,
  show: ReturnType<typeof useNotification>,
  { busy, startSave }: Pick<ParagraphDraft, "busy" | "startSave">,
): ParagraphMove {
  const t = useTranslations();
  const startAction = useActionStart();
  const [moving, setMoving] = useState(false);
  const [moveProblem, setMoveProblem] = useState<string>();
  const moveRef = useRef<HTMLButtonElement>(null);
  const focusNext = useNextFocus(!busy);
  function openMove(): void {
    setMoveProblem(undefined);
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
    setMoveProblem(undefined);
    startAction();
    startSave(async () => {
      const result = await attempt(() =>
        changeOutlineAction({ ...address, change }),
      );
      if (result === "failed") {
        setMoveProblem(t("essay.failed"));
        return;
      }
      if (result.kind !== "saved") {
        setMoveProblem(result.text ?? t("essay.failed"));
        return;
      }
      focusNext(() => moveRef.current);
      setMoving(false);
      show(t("essay.moved"));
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
