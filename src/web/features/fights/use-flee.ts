import { useTranslations } from "next-intl";
import { type RefObject, useLayoutEffect, useRef } from "react";
import { changeFightAction } from "@/actions/features/fights/fight-actions.ts";
import type { FightInProgress } from "@/domain/features/fights/fight.ts";
import type { Monster } from "@/domain/features/fights/monsters.ts";
import type { SavedAction } from "@/domain/shared/action-result.ts";
import { type Send, useAction } from "@/web/shared/use-action.ts";

interface Flee {
  readonly busy: boolean;
  readonly flee: () => void;
  readonly headingRef: RefObject<HTMLHeadingElement | null>;
}

interface Escape {
  readonly id: string;
  readonly monster: Monster;
  readonly flee: Send<SavedAction>;
  /** Left out when there is no way back. */
  readonly undo?: Send<SavedAction> | undefined;
}

/** Leaves a fight or a skirmish, and offers to return to it. */
function useFlee(from: Escape | undefined, failed: string): Flee {
  const t = useTranslations();
  const headingRef = useRef<HTMLHeadingElement>(null);
  const { start, run, busy, clearNotice } = useAction(failed);
  useLayoutEffect(() => clearNotice, [clearNotice]);
  const id = from?.id;
  const lastIdRef = useRef(id);
  useLayoutEffect(() => {
    if (id !== undefined && id !== lastIdRef.current) {
      lastIdRef.current = id;
      clearNotice();
    }
  }, [id, clearNotice]);
  function flee(): void {
    if (from === undefined) {
      return;
    }
    const { monster, undo } = from;
    headingRef.current?.focus({ preventScroll: true });
    start(from.flee, {
      notice: {
        message: t("fights.result.fled", { monster: monster.name }),
        undo: undo && ((): Promise<boolean> => run(undo, { notice: t("fights.fleeUndone") })),
      },
    });
  }
  return { busy, flee, headingRef };
}

function useFightFlee(fight: FightInProgress | undefined): Flee {
  const t = useTranslations();
  return useFlee(
    fight && {
      ...fight,
      flee: () => changeFightAction({ kind: "flee", fight: fight.id }),
      undo: () => changeFightAction({ kind: "undo-flee", fight: fight.id }),
    },
    t("fights.unavailable"),
  );
}

export { useFightFlee, useFlee };
