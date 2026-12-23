import { type RefObject, useCallback, useLayoutEffect, useRef } from "react";
import { changeFightAction } from "@/actions/features/fights/fight-actions.ts";
import { FIGHTS_COPY } from "@/copy/features/fights/fights.ts";
import { PASSAGES_COPY } from "@/copy/features/passages/passages.ts";
import type { FightInProgress } from "@/domain/features/fights/fight.ts";
import { useGrimoireAction } from "@/hooks/features/grimoires/use-grimoire-action.ts";
import { useNotification } from "@/hooks/shared/use-notification.ts";

interface Flee {
  readonly busy: boolean;
  readonly flee: () => void;
  readonly headingRef: RefObject<HTMLHeadingElement | null>;
}

// Flees the fight in progress and offers Undo in the notification. Flee's
// button goes away with the fight, so focus moves to the card's heading.
function useFlee(fight: FightInProgress | undefined): Flee {
  const headingRef = useRef<HTMLHeadingElement>(null);
  const show = useNotification();
  useLayoutEffect(
    () => (): void => {
      show(undefined);
    },
    [show],
  );
  const { start, run, busy } = useGrimoireAction(
    changeFightAction,
    FIGHTS_COPY.unavailable,
  );
  const flee = useCallback((): void => {
    if (fight === undefined) {
      return;
    }
    const { id, monster } = fight;
    headingRef.current?.focus({ preventScroll: true });
    show(undefined);
    function formProblem(message: string): void {
      show(message, { error: true });
    }
    start(
      { kind: "flee", fight: id },
      {
        keep: () => {
          show(FIGHTS_COPY.fled(monster.name), {
            action: {
              label: PASSAGES_COPY.undo,
              run: (): Promise<boolean> =>
                run(
                  { kind: "undo-flee", fight: id },
                  {
                    keep: () => {
                      show(FIGHTS_COPY.fleeUndone);
                    },
                    formProblem,
                  },
                ),
            },
          });
        },
        formProblem,
      },
    );
  }, [fight, run, show, start]);
  return { busy, flee, headingRef };
}

export { useFlee };
