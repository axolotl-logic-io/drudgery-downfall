import { describe, expect, test } from "vitest";
import { GNOME } from "#tests/shared/fight-view-test-kit.ts";
import { t } from "#tests/shared/site-text.ts";
import { attackRules } from "@/client/features/fights/attack-rules.ts";
import { SHORTFALL_WORDS_PER_DAMAGE } from "@/data/features/fights/monsters.ts";
import type { Monster } from "@/domain/features/fights/monsters.ts";

const HARMLESS: Monster = { ...GNOME, bite: 0, missedRecurring: 0 };

describe("fight text", () => {
  test.for([
    [{ bite: 7 }, t("fights.attackRules.bite", { damage: 7 })],
    [
      { missedRecurring: 4 },
      t("fights.attackRules.missedRecurring", { damage: 4 }),
    ],
    [
      { wordShortfall: { goal: 1200 } },
      t("fights.attackRules.wordShortfall", {
        words: SHORTFALL_WORDS_PER_DAMAGE,
        goal: 1200,
      }),
    ],
  ] as const)("attackRules of a monster with %j", ([attack, text]) => {
    expect(attackRules(t, { ...HARMLESS, ...attack })).toStrictEqual([text]);
  });
});
