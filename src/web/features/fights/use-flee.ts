import { useTranslations } from "next-intl";
import { type RefObject, useLayoutEffect, useRef } from "react";
import { changeFightAction } from "@/actions/features/fights/fight-actions.ts";
import type { FightInProgress } from "@/domain/features/fights/fight.ts";
import { useAction } from "@/web/shared/use-action.ts";

interface Flee {
  readonly busy: boolean;
  readonly flee: () => void;
  readonly headingRef: RefObject<HTMLHeadingElement | null>;
}

function useFlee(fight: FightInProgress | undefined): Flee {
  const t = useTranslations();
  const headingRef = useRef<HTMLHeadingElement>(null);
  const { start, run, busy, clearNotice } = useAction(t("fights.unavailable"));
  useLayoutEffect(() => clearNotice, [clearNotice]);
  const fightId = fight?.id;
  const lastFightRef = useRef(fightId);
  useLayoutEffect(() => {
    if (fightId !== undefined && fightId !== lastFightRef.current) {
      lastFightRef.current = fightId;
      clearNotice();
    }
  }, [fightId, clearNotice]);
  function flee(): void {
    if (fight === undefined) {
      return;
    }
    const { id, monster } = fight;
    headingRef.current?.focus({ preventScroll: true });
    start(() => changeFightAction({ kind: "flee", fight: id }), {
      notice: {
        message: t("fights.result.fled", { monster: monster.name }),
        undo: (): Promise<boolean> =>
          run(() => changeFightAction({ kind: "undo-flee", fight: id }), {
            notice: t("fights.fleeUndone"),
          }),
      },
    });
  }
  return { busy, flee, headingRef };
}

export { useFlee };
