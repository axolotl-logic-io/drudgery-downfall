import type { Reports } from "#src/cli/drudgery-dashboard/features/analytics/reports.ts";
import type { UseReport } from "#src/domain/features/analytics/reports.ts";

interface Measure {
  readonly name: string;
  readonly total: number;
  /** One value for each of the report's starts. */
  readonly values: readonly number[];
}

interface Counted {
  readonly startsOn: string | null;
  readonly count: number;
}

interface MeasureParts {
  readonly name: string;
  readonly countsOf: (report: UseReport) => readonly Counted[];
}

const MEASURES: readonly MeasureParts[] = [
  {
    name: "Active accounts",
    countsOf: ({ activeAccounts }: UseReport) =>
      activeAccounts.map(({ startsOn, accounts }) => ({
        startsOn,
        count: accounts,
      })),
  },
  {
    name: "Page views",
    countsOf: ({ pages }: UseReport) =>
      pages.map(({ startsOn, views }) => ({ startsOn, count: views })),
  },
  {
    name: "Saved actions",
    countsOf: ({ actions }: UseReport) =>
      actions.map(({ startsOn, saved }) => ({ startsOn, count: saved })),
  },
  {
    name: "Failed actions",
    countsOf: ({ actions }: UseReport) =>
      actions.map(({ startsOn, failed }) => ({ startsOn, count: failed })),
  },
  {
    name: "Fights",
    countsOf: ({ fights }: UseReport) =>
      fights.map(({ startsOn, fights: count }) => ({ startsOn, count })),
  },
];

function sum(rows: readonly Counted[]): number {
  return rows.reduce((total, { count }) => total + count, 0);
}

/** The numbers that the overview shows, with their course over time. */
function measuresOf({ totals, split, starts }: Reports): readonly Measure[] {
  return MEASURES.map(({ name, countsOf }) => {
    const byStart = Map.groupBy(countsOf(split), ({ startsOn }) => startsOn);
    return {
      name,
      // An account counts once here, however many days it was active.
      total: sum(countsOf(totals)),
      values: starts.map((start) => sum(byStart.get(start) ?? [])),
    };
  });
}

export type { Measure };
export { measuresOf };
