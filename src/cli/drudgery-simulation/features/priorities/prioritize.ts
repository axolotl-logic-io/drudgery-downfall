import type { CommandAnswer } from "@/cli/base/command.ts";
import { sectionText } from "@/cli/base/table.ts";
import { LICHESS_PARAMETERS } from "./lichess-parameters.ts";
import { average, simulatedRanking, TOP } from "./simulated-person.ts";

const FEWEST_TASKS = 5;
const LIST_SIZES = 5;
// 5, 10, 20, 40, and 80.
const TASK_COUNTS = Array.from(
  { length: LIST_SIZES },
  (_, doublings) => FEWEST_TASKS * 2 ** doublings,
);
const PEOPLE = 1000;
// Keeps the seeds of each task count apart.
const SEED_STEP = 100_003;
const SECONDS_PER_ANSWER = 5;
const SECONDS_PER_MINUTE = 60;
const PERCENT = 100;
const LOW_SHARE = 0.05;
const HALF = 0.5;
const HIGH_SHARE = 0.95;

interface Result {
  readonly tasks: number;
  readonly comparisons: {
    readonly min: number;
    readonly percentile5: number;
    readonly median: number;
    readonly percentile95: number;
    readonly max: number;
  };
  /** Averages over every simulated person. */
  readonly pairsRight: number;
  readonly topFound: number;
  readonly slotsOff: number;
}

/** Simulates people who each rank a list of this many tasks. */
function prioritizeResult(tasks: number, people: number): Result {
  const rankings = Array.from({ length: people }, (_, index) =>
    simulatedRanking(tasks, tasks * SEED_STEP + index),
  );
  const sorted = rankings
    .map(({ comparisons }) => comparisons)
    .toSorted((one, other) => one - other);
  function comparisonsAt(share: number): number {
    return sorted[Math.floor(share * (people - 1))] ?? 0;
  }
  return {
    tasks,
    comparisons: {
      min: comparisonsAt(0),
      percentile5: comparisonsAt(LOW_SHARE),
      median: comparisonsAt(HALF),
      percentile95: comparisonsAt(HIGH_SHARE),
      max: comparisonsAt(1),
    },
    pairsRight: average(rankings.map(({ pairsRight }) => pairsRight)),
    topFound: average(rankings.map(({ topFound }) => topFound)),
    slotsOff: average(rankings.map(({ slotsOff }) => slotsOff)),
  };
}

function percentText(share: number): string {
  return `${Math.round(PERCENT * share)}%`;
}

function timeText(comparisons: number): string {
  const minutes = (comparisons * SECONDS_PER_ANSWER) / SECONDS_PER_MINUTE;
  return `about ${Math.round(minutes)} min`;
}

function resultsText(results: readonly Result[]): string {
  return sectionText(
    "Results",
    [
      "Task #",
      "Min",
      "Median",
      "Max",
      "5th–95th percentile",
      `Time at ${SECONDS_PER_ANSWER} seconds each`,
      "Pairs ranked correctly",
      `True top ${TOP} found`,
      "Average slots from correct",
    ],
    results.map(({ tasks, comparisons, pairsRight, topFound, slotsOff }) => [
      tasks,
      comparisons.min,
      comparisons.median,
      comparisons.max,
      `${comparisons.percentile5}–${comparisons.percentile95}`,
      timeText(comparisons.median),
      percentText(pairsRight),
      percentText(topFound),
      slotsOff.toFixed(1),
    ]),
  );
}

function parametersText(): string {
  return sectionText(
    "Lichess parameters",
    ["Parameter", "Prioritize", "Lichess", "Same"],
    LICHESS_PARAMETERS.map(({ name, prioritize: ours, lichess }) => [
      name,
      ours,
      lichess,
      ours === lichess ? "yes" : "no",
    ]),
  );
}

function prioritize(): Promise<CommandAnswer> {
  const results = TASK_COUNTS.map((tasks) => prioritizeResult(tasks, PEOPLE));
  return Promise.resolve({
    text: `${resultsText(results)}\n\n${parametersText()}`,
    data: { results, parameters: LICHESS_PARAMETERS },
  });
}

export { prioritize, prioritizeResult };
