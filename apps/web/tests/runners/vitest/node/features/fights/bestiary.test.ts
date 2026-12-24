import { describe, expect, test } from "vitest";
import { bestiaryOf } from "@/rules/features/fights/bestiary.ts";
import {
  GLUTTON,
  GNOME,
  sampleMonster,
} from "../../../../../shared/fight-view-test-kit.ts";

const PARASITE = sampleMonster("parasite");

describe("the Bestiary's roster", () => {
  test("unlocks a monster at its circle, and counts slayings locked or not", () => {
    const bestiary = bestiaryOf(
      [GNOME, PARASITE, GNOME].map((monster) => ({ monster })),
      GLUTTON.circle,
    );

    expect(
      [GNOME, GLUTTON, PARASITE].map(({ id }) =>
        bestiary.find(({ monster }) => monster.id === id),
      ),
    ).toStrictEqual([
      { monster: GNOME, locked: false, slayings: 2 },
      { monster: GLUTTON, locked: false, slayings: 0 },
      { monster: PARASITE, locked: true, slayings: 1 },
    ]);
  });
});
