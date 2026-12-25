import { describe, expect, test } from "vitest";
import { GNOME } from "#tests/shared/fight-view-test-kit.ts";
import { t } from "#tests/shared/site-text.ts";
import { attackRules } from "@/components/features/fights/attack-rules.ts";
import type { Monster } from "@/domain/features/fights/monsters.ts";

const HARMLESS: Monster = { ...GNOME, bite: 0, missedRecurring: 0 };

describe("fight text", () => {
  test.for([
    [{ bite: 7 }, "Deals 7 damage at midnight"],
    [{ missedRecurring: 4 }, "Deals 4 damage per missed recurring task"],
    [
      { wordShortfall: { goal: 1200 } },
      "Deals 1 damage per 50 words below the daily goal of 1,200 (round up)",
    ],
  ] as const)("attackRules of a monster with %j", ([attack, text]) => {
    expect(attackRules(t, { ...HARMLESS, ...attack })).toStrictEqual([text]);
  });

  test.for([
    ["slaying", "The Gnome was slain."],
    ["fled", "You fled from the Gnome."],
    ["defeated", "The Gnome defeated you."],
  ] as const)("result of %s", ([outcome, text]) => {
    expect(t(`fights.result.${outcome}`, { monster: "Gnome" })).toBe(text);
  });
});
