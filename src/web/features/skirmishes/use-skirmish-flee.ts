import { useTranslations } from "next-intl";
import { changeSkirmishAction } from "@/actions/features/skirmishes/skirmish-actions.ts";
import type { SkirmishInProgress } from "@/shared/features/skirmishes/skirmish-view.ts";
import { useFlee } from "@/web/features/fights/use-flee.ts";

function useSkirmishFlee(skirmish: SkirmishInProgress | undefined): ReturnType<typeof useFlee> {
  const t = useTranslations();
  return useFlee(
    skirmish && {
      ...skirmish,
      flee: () => changeSkirmishAction({ kind: "flee", skirmish: skirmish.id }),
      // The skirmish ends for everyone when its host flees.
      undo: skirmish.isHost
        ? undefined
        : (): ReturnType<typeof changeSkirmishAction> =>
            changeSkirmishAction({ kind: "undo-flee", skirmish: skirmish.id }),
    },
    t("skirmish.changeFailed"),
  );
}

export { useSkirmishFlee };
