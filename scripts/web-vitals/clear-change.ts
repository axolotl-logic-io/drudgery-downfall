// Of 50 comparisons between equal versions, about one looks like a change.
const CHANCE_LIMIT = 0.02;
const HALF = 0.5;

function median(values: readonly number[]): number {
  const sorted = values.toSorted((one, other) => one - other);
  const middle = (sorted.length - 1) * HALF;
  const low = sorted[Math.floor(middle)] ?? Number.NaN;
  const high = sorted[Math.ceil(middle)] ?? Number.NaN;
  return (low + high) * HALF;
}

/** For each count of pairs won, how many orders of the runs give that count. */
function ordersByWins(ones: number, others: number): readonly number[] {
  let rows: number[][] = Array.from({ length: others + 1 }, () => [1]);
  for (let one = 1; one <= ones; one += 1) {
    const next: number[][] = [[1]];
    for (let other = 1; other <= others; other += 1) {
      const withOneLast = rows[other] ?? [];
      const withOtherLast = next[other - 1] ?? [];
      next.push(
        Array.from(
          { length: one * other + 1 },
          (_, wins) => (withOneLast[wins - other] ?? 0) + (withOtherLast[wins] ?? 0),
        ),
      );
    }
    rows = next;
  }
  return rows[others] ?? [];
}

/**
 * How often equal versions would differ this much by chance: the exact
 * two-sided Mann-Whitney test. It ranks the runs, so one slow run can't decide.
 */
function chanceOfDifference(before: readonly number[], after: readonly number[]): number {
  const pairs = before.length * after.length;
  const wins = before
    .flatMap((old) => after.map((value) => (Math.sign(value - old) + 1) * HALF))
    .reduce((sum, win) => sum + win, 0);
  const fewest = Math.ceil(Math.min(wins, pairs - wins));
  const orders = ordersByWins(before.length, after.length);
  const all = orders.reduce((sum, count) => sum + count, 0);
  const asUneven = orders.slice(0, fewest + 1).reduce((sum, count) => sum + count, 0);
  return Math.min(1, (2 * asUneven) / all);
}

/** Whether the runs show a change of at least `least` that chance hardly explains. */
function isClearChange(
  before: readonly number[],
  after: readonly number[],
  least: number,
): boolean {
  return (
    Math.abs(median(after) - median(before)) >= least &&
    chanceOfDifference(before, after) <= CHANCE_LIMIT
  );
}

export { chanceOfDifference, isClearChange, median };
