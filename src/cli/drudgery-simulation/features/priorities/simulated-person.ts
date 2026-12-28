import { ratingAfter } from "@/rules/features/priorities/priority-rating.ts";
import {
  NEW_PRIORITY,
  SETTLED_DEVIATION,
} from "@/shared/constants/priorities.ts";
import { seededRandom } from "./seeded-random.ts";

const TOP = 3;
// How far apart a person's preferences are, in rating points. With a lower
// number, the person gives less consistent answers.
const PREFERENCE_SPREAD = 350;
// In Elo, a lead of 400 points means odds of 10 to 1.
const ELO_BASE = 10;
const ELO_SCALE = 400;

interface Item {
  readonly preference: number;
  priority: Parameters<typeof ratingAfter>[0];
}

interface Pair {
  readonly first: Item;
  readonly second: Item;
}

interface Ranking {
  readonly comparisons: number;
  /** The share of all pairs that are in the person's own order. */
  readonly pairsRight: number;
  /** The share of the person's own top tasks that are in the ranking's top. */
  readonly topFound: number;
  /** How many slots a task is from its place in the person's own order. */
  readonly slotsOff: number;
}

// The Box-Muller transform: most preferences are near the middle.
function randomPreference(random: () => number): number {
  return (
    Math.sqrt(-2 * Math.log(1 - random())) * Math.cos(2 * Math.PI * random())
  );
}

function average(values: readonly number[]): number {
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

function pairsOf(items: readonly Item[]): readonly Pair[] {
  return items.flatMap((first, index) =>
    items.slice(index + 1).map((second) => ({ first, second })),
  );
}

// The same choice as pairColumn in priority-reads.ts. Items start in a random
// order, so their positions stand in for their IDs.
function takeNextPair(unseen: Set<Pair>): Pair | undefined {
  let best: Pair | undefined;
  let bestDeviation = SETTLED_DEVIATION;
  let bestGap = Number.POSITIVE_INFINITY;
  for (const pair of unseen) {
    const { first, second } = pair;
    const deviation = Math.max(
      first.priority.deviation,
      second.priority.deviation,
    );
    const gap = Math.abs(first.priority.rating - second.priority.rating);
    if (
      !(
        deviation > bestDeviation ||
        (best !== undefined && deviation === bestDeviation && gap < bestGap)
      )
    ) {
      continue;
    }
    best = pair;
    bestDeviation = deviation;
    bestGap = gap;
  }
  if (best !== undefined) {
    unseen.delete(best);
  }
  return best;
}

function answer({ first, second }: Pair, random: () => number): void {
  const lead = (first.preference - second.preference) * PREFERENCE_SPREAD;
  const chance = 1 / (1 + ELO_BASE ** (-lead / ELO_SCALE));
  const score = random() < chance ? 1 : 0;
  const { priority } = first;
  first.priority = ratingAfter(priority, second.priority, score);
  second.priority = ratingAfter(second.priority, priority, 1 - score);
}

function isRankedRight({ first, second }: Pair): boolean {
  return (
    (first.priority.rating - second.priority.rating) *
      (first.preference - second.preference) >
    0
  );
}

/**
 * Simulates a person who answers Prioritize's questions until it has no more.
 * The same seed always gives the same person and answers.
 */
function simulatedRanking(tasks: number, seed: number): Ranking {
  const random = seededRandom(seed);
  const items = Array.from(
    { length: tasks },
    (): Item => ({
      preference: randomPreference(random),
      priority: NEW_PRIORITY,
    }),
  );
  const pairs = pairsOf(items);
  const unseen = new Set(pairs);
  let pair = takeNextPair(unseen);
  while (pair !== undefined) {
    answer(pair, random);
    pair = takeNextPair(unseen);
  }
  const ranked = items.toSorted(
    (one, other) => other.priority.rating - one.priority.rating,
  );
  const preferred = items.toSorted(
    (one, other) => other.preference - one.preference,
  );
  const favorites = new Set(preferred.slice(0, TOP));
  return {
    comparisons: pairs.length - unseen.size,
    pairsRight: pairs.filter(isRankedRight).length / pairs.length,
    topFound:
      ranked.slice(0, TOP).filter((item) => favorites.has(item)).length / TOP,
    slotsOff: average(
      ranked.map((item, slot) => Math.abs(slot - preferred.indexOf(item))),
    ),
  };
}

export { average, simulatedRanking, TOP };
