import { useCallback, useLayoutEffect } from "react";
import { changeFightAction } from "@/actions/fights/fight-actions.ts";
import { useNotification } from "@/client/shared/ui/use-notification.ts";
import { useGrimoireAction } from "@/client/shared/use-grimoire-action.ts";
import type { FightInProgress } from "@/shared/domain/fights/fight.ts";
import { FIGHTS_COPY } from "@/shared/presentation/copy/fights.ts";
import { PASSAGES_COPY } from "@/shared/presentation/copy/passages.ts";

interface Flee {
  readonly busy: boolean;
  readonly flee: () => void;
}

// Flees the fight in progress and offers Undo in the notification. Flee's
// button goes away with the fight, so the caller says where focus moves.
function useFlee(
  fight: FightInProgress | undefined,
  moveFocus: () => void,
): Flee {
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
    moveFocus();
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
  }, [fight, moveFocus, run, show, start]);
  return { busy, flee };
}

export { useFlee };
