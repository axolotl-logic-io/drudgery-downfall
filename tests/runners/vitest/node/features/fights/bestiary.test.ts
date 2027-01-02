import { describe, expect, test } from "vitest";
import { GLUTTON, GNOME, sampleMonster } from "#tests/shared/fight-view-test-kit.ts";
import { bestiaryOf } from "@/rules/features/fights/bestiary.ts";

const PARASITE = sampleMonster("parasite");

describe("the Bestiary's roster", () => {
  test("unlocks the monsters whose lures the user owns, and counts slayings locked or not", () => {
    const bestiary = bestiaryOf(
      [GNOME, PARASITE, GNOME].map((monster) => ({ monster })),
      [GNOME.id, GLUTTON.id],
    );

    expect(
      [GNOME, GLUTTON, PARASITE].map(({ id }) => bestiary.find(({ monster }) => monster.id === id)),
    ).toStrictEqual([
      { monster: GNOME, locked: false, slayings: 2 },
      { monster: GLUTTON, locked: false, slayings: 0 },
      { monster: PARASITE, locked: true, slayings: 1 },
    ]);
  });
});
