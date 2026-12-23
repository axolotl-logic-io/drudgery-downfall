import { useCallback } from "react";
import type { EssayAddress } from "@/domain/features/essays/essay-address.ts";
import type { ParagraphView } from "@/domain/features/essays/paragraph.ts";
import type { ParagraphContext } from "@/hooks/features/essays/use-paragraph-context.ts";
import type { ParagraphDraft } from "@/hooks/features/essays/use-paragraph-draft.ts";
import { paragraphPath } from "@/util/features/essays/essay-path.ts";

interface ParagraphNavigation {
  readonly openContext: (paragraph: ParagraphView) => void;
  readonly movePrevious: () => void;
  readonly moveNext: () => void;
}

// Opens the essay's other paragraphs. A draft with unsaved text or a conflict
// goes through save first, which opens the paragraph once the text is safe.
function useParagraphNavigation(
  address: EssayAddress,
  {
    dirty,
    conflict,
    open,
    save,
  }: Pick<ParagraphDraft, "dirty" | "conflict" | "open" | "save">,
  { previous, next }: Pick<ParagraphContext, "previous" | "next">,
): ParagraphNavigation {
  const saveBeforeNavigation = dirty || conflict !== undefined;
  const move = useCallback(
    (
      direction: "previous" | "next",
      paragraph: ParagraphView | undefined,
    ): void => {
      if (paragraph !== undefined) {
        if (saveBeforeNavigation) {
          save({ destination: { kind: direction } });
        } else {
          open(paragraph.id);
        }
      }
    },
    [open, save, saveBeforeNavigation],
  );

  const openContext = useCallback(
    (paragraph: ParagraphView): void => {
      if (saveBeforeNavigation) {
        save({
          destination: {
            kind: "route",
            href: paragraphPath(address, { id: paragraph.id }),
          },
        });
      } else {
        open(paragraph.id);
      }
    },
    [address, open, save, saveBeforeNavigation],
  );

  const movePrevious = useCallback((): void => {
    move("previous", previous);
  }, [move, previous]);
  const moveNext = useCallback((): void => {
    move("next", next);
  }, [move, next]);
  return { openContext, movePrevious, moveNext };
}

export { useParagraphNavigation };
