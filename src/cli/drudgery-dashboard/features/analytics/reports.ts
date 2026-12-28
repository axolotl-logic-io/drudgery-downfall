import { readHealth } from "#src/cli/drudgery/features/analytics/health.ts";
import { readUsage } from "#src/cli/drudgery/features/analytics/usage.ts";
import { readFeedback } from "#src/cli/drudgery/features/feedback/read-feedback.ts";
import type { Reading } from "#src/cli/drudgery-dashboard/base/use-answer.ts";
import type {
  HealthReport,
  UseReport,
} from "#src/domain/features/analytics/reports.ts";
import type { FeedbackList } from "#src/domain/features/feedback/feedback-list.ts";
import { systemNowMs } from "#src/shared/clock.ts";
import { DAYS_PER_WEEK, MS_PER_DAY } from "#src/shared/constants/time.ts";

const RANGE_NAMES = ["1d", "7d", "30d", "90d"] as const;
type Range = (typeof RANGE_NAMES)[number];

const PERIOD_DAYS = { day: 1, week: DAYS_PER_WEEK } as const;
const DATE_LENGTH = 10;

interface RangeParts {
  readonly name: string;
  /** The length of time that each bar in a chart covers. */
  readonly period: keyof typeof PERIOD_DAYS;
}

const RANGES: Readonly<Record<Range, RangeParts>> = {
  "1d": { name: "Last day", period: "day" },
  "7d": { name: "Last 7 days", period: "day" },
  "30d": { name: "Last 30 days", period: "day" },
  "90d": { name: "Last 90 days", period: "week" },
};

interface DashboardChoices {
  readonly since: Range;
  readonly includeTests: boolean;
  readonly excludeAdmins: boolean;
}

interface Reports {
  readonly health: HealthReport;
  readonly totals: UseReport;
  /** The same use, split by the range's day or week. */
  readonly split: UseReport;
  /** From everyone that the other reports count. */
  readonly feedback: FeedbackList;
  /** Every day or week in the range, oldest first. */
  readonly starts: readonly string[];
  readonly readAtMs: number;
}

function utcDate(ms: number): string {
  return new Date(ms).toISOString().slice(0, DATE_LENGTH);
}

// A report leaves out the days and weeks that nobody used the site.
function periodStarts(
  since: string,
  untilMs: number,
  days: number,
): readonly string[] {
  const starts: string[] = [];
  for (let ms = Date.parse(since); ms <= untilMs; ms += days * MS_PER_DAY) {
    starts.push(utcDate(ms));
  }
  return starts;
}

async function readReports(
  choices: DashboardChoices,
  reading: Reading,
): Promise<Reports> {
  const { period } = RANGES[choices.since];
  const [health, totals, split, feedback] = await Promise.all([
    readHealth(choices, reading),
    readUsage(choices, reading),
    readUsage({ ...choices, period }, reading),
    readFeedback({ ...choices, all: true }, reading),
  ]);
  const readAtMs = systemNowMs();
  return {
    health,
    totals,
    split,
    feedback,
    starts: periodStarts(split.since, readAtMs, PERIOD_DAYS[period]),
    readAtMs,
  };
}

export type { DashboardChoices, Range, Reports };
export { RANGE_NAMES, RANGES, readReports };
