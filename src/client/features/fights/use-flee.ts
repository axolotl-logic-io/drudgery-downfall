import { useTranslations } from "next-intl";
import { type RefObject, useLayoutEffect, useRef } from "react";
import { changeFightAction } from "@/actions/features/fights/fight-actions.ts";
import { useGrimoireAction } from "@/client/features/grimoires/use-grimoire-action.ts";
import { useNotification } from "@/client/shared/use-notification.ts";
import type { FightInProgress } from "@/domain/features/fights/fight.ts";

interface Flee {
  readonly busy: boolean;
  readonly flee: () => void;
  readonly headingRef: RefObject<HTMLHeadingElement | null>;
}

function useFlee(fight: FightInProgress | undefined): Flee {
  const t = useTranslations();
  const headingRef = useRef<HTMLHeadingElement>(null);
  const show = useNotification();
  useLayoutEffect(
    () => (): void => {
      show(undefined);
    },
    [show],
  );
  const fightId = fight?.id;
  const lastFightRef = useRef(fightId);
  useLayoutEffect(() => {
    if (fightId !== undefined && fightId !== lastFightRef.current) {
      lastFightRef.current = fightId;
      show(undefined);
    }
  }, [fightId, show]);
  const { start, run, busy } = useGrimoireAction(
    changeFightAction,
    t("fights.unavailable"),
  );
  function flee(): void {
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
          show(t("fights.result.fled", { monster: monster.name }), {
            action: {
              label: t("passages.undo"),
              run: (): Promise<boolean> =>
                run(
                  { kind: "undo-flee", fight: id },
                  {
                    keep: () => {
                      show(t("fights.fleeUndone"));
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
  }
  return { busy, flee, headingRef };
}

export { useFlee };
