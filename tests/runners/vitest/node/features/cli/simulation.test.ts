import { describe, expect, test } from "vitest";
import { printedBy } from "#tests/runners/vitest/shared/program-test-kit.ts";
import { LICHESS_PARAMETERS } from "@/cli/drudgery-simulation/features/priorities/lichess-parameters.ts";
import { prioritizeResult } from "@/cli/drudgery-simulation/features/priorities/prioritize.ts";
import { runSimulation } from "@/cli/drudgery-simulation/program.ts";

const PEOPLE = 50;

describe(runSimulation, () => {
  test("lists its commands", async () => {
    const { status, stdout } = await printedBy(() => runSimulation(["help"]));
    expect(status).toBe(0);
    expect(stdout).toContain("drudgery-simulation prioritize");
  });

  test("needs a command", async () => {
    const { status, stderr } = await printedBy(() => runSimulation([]));
    expect(status).toBe(2);
    expect(stderr).toContain("drudgery-simulation help");
  });
});

describe(prioritizeResult, () => {
  test("gives the same result every time", () => {
    expect(prioritizeResult(10, PEOPLE)).toStrictEqual(
      prioritizeResult(10, PEOPLE),
    );
  });

  test("asks about every pair in a short list", () => {
    expect(prioritizeResult(5, PEOPLE).comparisons).toStrictEqual({
      min: 10,
      percentile5: 10,
      median: 10,
      percentile95: 10,
      max: 10,
    });
  });

  test("asks about fewer pairs in a longer list, and ranks most correctly", () => {
    const { comparisons, pairsRight, slotsOff } = prioritizeResult(20, PEOPLE);
    expect(comparisons.max).toBeLessThan(190);
    expect(pairsRight).toBeGreaterThan(0.75);
    // A random order is about 6.6 slots off.
    expect(slotsOff).toBeLessThan(4);
  });
});

test("the settings match Lichess's, apart from three", () => {
  expect(
    LICHESS_PARAMETERS.filter(
      ({ prioritize, lichess }) => prioritize !== lichess,
    ).map(({ name }) => name),
  ).toStrictEqual([
    "Rating periods per day",
    "Deviation that counts as settled",
    "Volatility widens deviation after a result",
  ]);
});
