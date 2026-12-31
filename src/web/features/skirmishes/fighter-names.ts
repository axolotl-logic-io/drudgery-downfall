import type { FighterId } from "@/domain/features/skirmishes/skirmish.ts";
import type { Translate } from "@/i18n/translate.ts";
import type { NamedFighter } from "@/shared/features/skirmishes/skirmish-view.ts";

const NAME_LIST = new Intl.ListFormat("en");

/** Calls the reader "You", and everyone else by nickname. */
function fighterName(t: Translate, { id, nickname }: NamedFighter, own?: FighterId): string {
  return id === own ? t("skirmish.you") : nickname;
}

function fighterNames(t: Translate, fighters: readonly NamedFighter[], own?: FighterId): string {
  const ownFirst = fighters.toSorted((a, b) => Number(b.id === own) - Number(a.id === own));
  return NAME_LIST.format(ownFirst.map((fighter) => fighterName(t, fighter, own)));
}

export { fighterName, fighterNames };
