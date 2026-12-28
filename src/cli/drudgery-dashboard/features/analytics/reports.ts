import { readHealth } from "@/cli/drudgery/features/analytics/health.ts";
import { readUsage } from "@/cli/drudgery/features/analytics/usage.ts";
import { readFeedback } from "@/cli/drudgery/features/feedback/read-feedback.ts";
import type { Reading } from "@/cli/drudgery-dashboard/base/use-answer.ts";
import type {
  HealthReport,
  UseReport,
} from "@/domain/features/analytics/reports.ts";
import type { FeedbackList } from "@/domain/features/feedback/feedback-list.ts";
import { systemNow } from "@/shared/clock.ts";
import {
  type ChartPeriod,
  periodStarts,
} from "@/shared/features/analytics/report-periods.ts";

const RANGE_NAMES = ["1d", "7d", "30d", "90d"] as const;
type Range = (typeof RANGE_NAMES)[number];

interface RangeParts {
  readonly name: string;
  /** The length of time that each bar in a chart covers. */
  readonly period: ChartPeriod;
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
  const readAt = systemNow();
  return {
    health,
    totals,
    split,
    feedback,
    starts: periodStarts(split.since, readAt, period),
    readAtMs: readAt.getTime(),
  };
}

export type { DashboardChoices, Range, Reports };
export { RANGE_NAMES, RANGES, readReports };
