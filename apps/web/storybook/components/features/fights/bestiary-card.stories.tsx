import { BestiaryCard } from "@/components/features/fights/bestiary-card.tsx";
import { MS_PER_DAY } from "@/constants/shared/time.ts";
import { MASTERY_SLAYINGS, MONSTERS } from "@/data/features/fights/monsters.ts";
import type { Bestiary } from "@/domain/features/fights/bestiary.ts";
import type { Monster } from "@/domain/features/fights/monsters.ts";
import { bestiaryOf } from "@/rules/features/fights/bestiary.ts";
import preview from "../../../../.storybook/preview.tsx";

interface SlayingFact {
  readonly at: Date;
  readonly monster: Monster;
}

const FIRST_SLAYING = new Date("2026-03-01T12:00:00Z");
const TIME_ZONE = "UTC";
const PARTIAL_CIRCLE = 6;
const PARTIAL_SLAYINGS = 3;
const OVER_MASTERY_SLAYINGS = 12;
const FULL_CIRCLE = 150;

// Slays each monster the given number of times, one day apart.
function slayingsOf(
  monsters: readonly Monster[],
  times: number,
): readonly SlayingFact[] {
  return monsters.flatMap((monster) =>
    Array.from({ length: times }, (_unused, day) => ({
      at: new Date(FIRST_SLAYING.getTime() + day * MS_PER_DAY),
      monster,
    })),
  );
}

const EMPTY: Bestiary = bestiaryOf([], 1, TIME_ZONE);
const PARTIAL: Bestiary = bestiaryOf(
  slayingsOf(
    MONSTERS.filter((monster) => monster.circle <= PARTIAL_CIRCLE),
    PARTIAL_SLAYINGS,
  ),
  PARTIAL_CIRCLE,
  TIME_ZONE,
);
const MASTERED: Bestiary = bestiaryOf(
  slayingsOf(MONSTERS, MASTERY_SLAYINGS),
  FULL_CIRCLE,
  TIME_ZONE,
);
const OVER_MASTERY: Bestiary = bestiaryOf(
  slayingsOf(
    MONSTERS.filter((monster) => monster.circle === 1),
    OVER_MASTERY_SLAYINGS,
  ),
  1,
  TIME_ZONE,
);

// The profile's bestiary: each monster with its slayings, its latest date,
// its mastery meter, and an unlock note for locked monsters.
const meta = preview.meta({
  component: BestiaryCard,
  args: { bestiary: EMPTY },
});

export const Empty = meta.story({});

export const Partial = meta.story({ args: { bestiary: PARTIAL } });

export const Mastered = meta.story({ args: { bestiary: MASTERED } });

// Slayings past the mastery count still show a full meter.
export const OverMastery = meta.story({ args: { bestiary: OVER_MASTERY } });
