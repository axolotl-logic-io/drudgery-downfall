import { SHORTFALL_WORDS_PER_DAMAGE } from "@/data/features/fights/monsters.ts";
import type { Monster } from "@/domain/features/fights/monsters.ts";
import type { Translate } from "@/i18n/translate.ts";
import type { FightMode } from "@/shared/constants/fights.ts";

/** How a monster attacks, which depends on the kind of fight. */
function attackRules(
  t: Translate,
  { attack, bite, missedRecurring, wordShortfall }: Monster,
  mode: FightMode,
): readonly string[] {
  if (mode === "live") {
    return [t("fights.attackRules.live", { damage: attack })];
  }
  const rules: string[] = [];
  if (bite > 0) {
    rules.push(t("fights.attackRules.bite", { damage: bite }));
  }
  if (missedRecurring > 0) {
    rules.push(t("fights.attackRules.missedRecurring", { damage: missedRecurring }));
  }
  if (wordShortfall !== undefined) {
    rules.push(
      t("fights.attackRules.wordShortfall", {
        words: SHORTFALL_WORDS_PER_DAMAGE,
        goal: wordShortfall.goal,
      }),
    );
  }
  return rules;
}

export { attackRules };
