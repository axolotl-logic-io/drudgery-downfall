import { describe, expect, test } from "vitest";
import type { Monster, MonsterId } from "@/domain/features/fights/monsters.ts";
import { bestiaryOf } from "@/rules/features/fights/bestiary.ts";
import {
  GLUTTON,
  GNOME,
  sampleMonster,
} from "../../../../../shared/fight-view-test-kit.ts";

const ROSTER_COUNT = 6;
const CIRCLE_FIVE = 5;
const SLAYING_DATE = new Date("2026-12-02T12:00:00Z");
const PARASITE = sampleMonster("parasite");

function slayings(
  monster: Monster,
  count: number,
): Parameters<typeof bestiaryOf>[0] {
  return Array.from({ length: count }, () => ({
    at: SLAYING_DATE,
    monster,
  }));
}

describe("mastery of a monster in the Bestiary", () => {
  const cases: readonly {
    readonly monster: Monster;
    readonly count: number;
    readonly mastery: number;
  }[] = [
    { monster: GNOME, count: 3, mastery: 3 },
    { monster: GLUTTON, count: 9, mastery: 9 },
    { monster: GLUTTON, count: 10, mastery: 10 },
    { monster: GLUTTON, count: 12, mastery: 10 },
    { monster: PARASITE, count: 1, mastery: 1 },
  ];

  test.for(cases)(
    "shows $mastery progress for $count slayings of $monster.name",
    ({ monster, count, mastery }) => {
      const bestiary = bestiaryOf(slayings(monster, count), CIRCLE_FIVE, "UTC");

      expect(
        bestiary.rows.find((row) => row.monster.id === monster.id),
      ).toMatchObject({
        mastery,
        slayings: { count },
      });
    },
  );

  const unslain: readonly {
    readonly monster: MonsterId;
    readonly mastery: number | undefined;
  }[] = [
    { monster: "gnome", mastery: 0 },
    { monster: "glutton", mastery: undefined },
  ];

  test.for(unslain)(
    "shows $mastery progress for an unslain $monster",
    ({ monster, mastery }) => {
      const bestiary = bestiaryOf([], CIRCLE_FIVE, "UTC");

      expect(
        bestiary.rows.find((row) => row.monster.id === monster),
      ).toMatchObject({
        mastery,
        slayings: undefined,
      });
    },
  );
});

describe("the Bestiary's roster", () => {
  test.for([
    { circle: 1, unlocked: ["gnome"] },
    { circle: 5, unlocked: ["gnome"] },
    { circle: 6, unlocked: ["gnome", "glutton"] },
    { circle: 11, unlocked: ["gnome", "glutton", "troglodyte"] },
    { circle: 16, unlocked: ["gnome", "glutton", "troglodyte", "parasite"] },
    {
      circle: 21,
      unlocked: ["gnome", "glutton", "troglodyte", "parasite", "ifrit"],
    },
    {
      circle: 26,
      unlocked: [
        "gnome",
        "glutton",
        "troglodyte",
        "parasite",
        "ifrit",
        "daemon",
      ],
    },
  ])(
    "unlocks the expected roster at circle $circle",
    ({ circle, unlocked }) => {
      const bestiary = bestiaryOf([], circle, "UTC");

      expect(bestiary.rows).toHaveLength(ROSTER_COUNT);
      expect(
        bestiary.rows
          .filter(({ locked }) => !locked)
          .map(({ monster }) => monster.id),
      ).toStrictEqual(unlocked);
    },
  );
});
