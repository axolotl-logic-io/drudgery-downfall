import { useTranslations } from "next-intl";
import { type RefObject, useLayoutEffect, useRef } from "react";
import { changeSkirmishAction } from "@/actions/features/skirmishes/skirmish-actions.ts";
import type { SkirmishInProgress } from "@/shared/features/skirmishes/skirmish-view.ts";
import { useAction } from "@/web/shared/use-action.ts";

interface Flee {
  readonly busy: boolean;
  readonly flee: () => void;
  readonly headingRef: RefObject<HTMLHeadingElement | null>;
}

/** A host who fights with others ends the fight for everyone, so that can't be undone. */
function endsForOthers({
  isHost,
  fighterCount,
}: Pick<SkirmishInProgress, "isHost" | "fighterCount">): boolean {
  return isHost && fighterCount > 1;
}

/** Leaves a fight, and offers to return to it. */
function useSkirmishFlee(skirmish: SkirmishInProgress | undefined): Flee {
  const t = useTranslations();
  const headingRef = useRef<HTMLHeadingElement>(null);
  const { start, run, busy, clearNotice } = useAction(t("skirmish.changeFailed"));
  useLayoutEffect(() => clearNotice, [clearNotice]);
  const id = skirmish?.id;
  const lastIdRef = useRef(id);
  useLayoutEffect(() => {
    if (id !== undefined && id !== lastIdRef.current) {
      lastIdRef.current = id;
      clearNotice();
    }
  }, [id, clearNotice]);
  function flee(): void {
    if (skirmish === undefined) {
      return;
    }
    const change = { skirmish: skirmish.id };
    headingRef.current?.focus({ preventScroll: true });
    start(() => changeSkirmishAction({ kind: "flee", ...change }), {
      notice: {
        message: t("fights.result.fled", { monster: skirmish.monster.name }),
        undo: endsForOthers(skirmish)
          ? undefined
          : (): Promise<boolean> =>
              run(() => changeSkirmishAction({ kind: "undo-flee", ...change }), {
                notice: t("fights.fleeUndone"),
              }),
      },
    });
  }
  return { busy, flee, headingRef };
}

export { endsForOthers, useSkirmishFlee };
