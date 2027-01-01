import { SHORTFALL_WORDS_PER_DAMAGE } from "@/data/features/fights/monsters.ts";
import type { Monster } from "@/domain/features/fights/monsters.ts";
import type { Translate } from "@/i18n/translate.ts";

function attackRules(
  t: Translate,
  { bite, missedRecurring, wordShortfall, skirmish }: Monster,
): readonly string[] {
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
  if (skirmish !== undefined) {
    rules.push(t("fights.attackRules.skirmish", { damage: skirmish.attack }));
  }
  return rules;
}

export { attackRules };
