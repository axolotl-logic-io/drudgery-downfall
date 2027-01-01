import type { Monster } from "@/domain/features/fights/monsters.ts";
import type { FighterId } from "@/domain/features/skirmishes/skirmish.ts";
import type { Translate } from "@/i18n/translate.ts";
import { IDLE_ROUNDS } from "@/shared/constants/skirmishes.ts";
import type { BattleLogLine } from "@/shared/features/skirmishes/skirmish-view.ts";
import { fighterName, fighterNames } from "@/web/features/skirmishes/fighter-names.ts";

type LineOf<Kind extends BattleLogLine["kind"]> = Extract<BattleLogLine, { readonly kind: Kind }>;

interface Reading {
  readonly t: Translate;
  readonly monster: Monster;
  /** The reader, if they fight. */
  readonly own: FighterId | undefined;
}

function potionText({ t, own }: Reading, line: LineOf<"potion">): string {
  const { by, on, potion, restored } = line;
  const fighter = fighterName(t, by, own);
  if (by.id === on.id) {
    return t("skirmish.log.drank", { fighter, potion, restored });
  }
  return t(potion === "healing" ? "skirmish.log.healed" : "skirmish.log.resurrected", {
    fighter,
    target: on.id === own ? "you" : "other",
    name: on.nickname,
    restored,
  });
}

function damageText({ t, own }: Reading, { fighters, damage }: LineOf<"damage">): string {
  const [fighter, ...others] = fighters;
  return fighter === undefined || others.length > 0
    ? t("skirmish.log.damageByMany", { count: fighters.length, damage })
    : t("skirmish.log.damage", { fighter: fighterName(t, fighter, own), damage });
}

function battleLogText(reading: Reading, line: BattleLogLine): string {
  const { t, monster, own } = reading;
  const { name } = monster;
  switch (line.kind) {
    case "began":
      return t("skirmish.log.began", { monster: name });
    case "joined":
    case "left":
      return t(`skirmish.log.${line.kind}`, { fighter: fighterName(t, line.fighter, own) });
    case "damage":
      return damageText(reading, line);
    case "potion":
      return potionText(reading, line);
    case "break": {
      const began = t("skirmish.log.break", { monster: name });
      return line.doomed.length === 0
        ? began
        : `${began} ${t("skirmish.log.doomed", { fighters: fighterNames(t, line.doomed, own) })}`;
    }
    case "attack": {
      const { attack } = monster;
      const attacked = t("skirmish.log.attack", { round: line.round, monster: name, attack });
      return line.died.length === 0
        ? attacked
        : `${attacked} ${t("skirmish.log.died", { fighters: fighterNames(t, line.died, own) })}`;
    }
    case "midnight": {
      const { fighter, damage, died } = line;
      const attacked = t("skirmish.log.midnight", {
        monster: name,
        target: fighter.id === own ? "you" : "other",
        name: fighter.nickname,
        damage,
      });
      return died
        ? `${attacked} ${t("skirmish.log.died", { fighters: fighterName(t, fighter, own) })}`
        : attacked;
    }
    case "slain":
      return line.by === undefined
        ? t("skirmish.log.slainByNobody", { monster: name })
        : t("skirmish.log.slain", { fighter: fighterName(t, line.by, own), monster: name });
    case "idle":
      return t("skirmish.log.idle", { monster: name, rounds: IDLE_ROUNDS });
    case "defeated":
      return t("skirmish.log.defeated", { monster: name });
    case "host-fled":
      return t("skirmish.log.hostFled");
    default:
      return line satisfies never;
  }
}

export { battleLogText };
