import type { SkirmishOutcome } from "@/domain/features/skirmishes/skirmish.ts";
import type { Translate } from "@/i18n/translate.ts";
import { IDLE_ROUNDS } from "@/shared/constants/skirmishes.ts";
import type { SkirmishView, SkirmishViewer } from "@/shared/features/skirmishes/skirmish-view.ts";
import { fighterName } from "@/web/features/skirmishes/fighter-names.ts";

interface Ending {
  readonly heading: string;
  readonly text: string;
}

function outcomeEnding(
  t: Translate,
  outcome: SkirmishOutcome,
  { monster, host, lastHitBy, round }: SkirmishView,
  viewer?: SkirmishViewer,
): Ending {
  const { name } = monster;
  switch (outcome) {
    case "slaying":
      return {
        heading: t("skirmish.ended.won", { monster: name }),
        text:
          lastHitBy === undefined
            ? t("skirmish.ended.wonByNobody")
            : t("skirmish.ended.wonBy", {
                fighter: fighterName(t, lastHitBy, viewer?.fighter),
                round: round ?? 0,
              }),
      };
    case "defeated":
      return {
        heading: t("skirmish.ended.over"),
        text: t("skirmish.ended.defeated", { monster: name }),
      };
    case "idle":
      return {
        heading: t("skirmish.ended.over"),
        text: t("skirmish.ended.idle", { monster: name, rounds: IDLE_ROUNDS }),
      };
    case "fled": {
      const heading = t("skirmish.ended.over");
      if (viewer?.isHost === true) {
        return { heading, text: t("skirmish.ended.youFled", { monster: name }) };
      }
      return {
        heading,
        text:
          host === undefined
            ? t("skirmish.ended.hostGone", { monster: name })
            : t("skirmish.ended.hostFled", { host: host.nickname, monster: name }),
      };
    }
    default:
      return outcome satisfies never;
  }
}

export type { Ending };
export { outcomeEnding };
