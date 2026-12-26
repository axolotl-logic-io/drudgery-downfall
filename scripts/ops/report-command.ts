import process from "node:process";
import { parseArgs } from "node:util";
import { reportUsage } from "#scripts/development/steps.ts";
import {
  firstReportDay,
  type ReportOptions,
} from "#src/server/features/analytics/report-window.ts";
import { DAYS_KEPT } from "#src/shared/constants/analytics.ts";
import { isOpsEnvironment, withOpsDatabase } from "./environment.ts";

const DATE_LENGTH = 10;
const DEFAULT_DAYS = "7";
const WHOLE_NUMBER = /^\d+$/u;

interface ReportRequest {
  readonly environment: string;
  readonly days: number;
  readonly shouldIncludeTests: boolean;
}

function readRequest(args: string[]): ReportRequest | undefined {
  try {
    const { positionals, values } = parseArgs({
      args,
      allowPositionals: true,
      options: {
        days: { type: "string", default: DEFAULT_DAYS },
        "include-tests": { type: "boolean", default: false },
      },
    });
    const [environment, ...extra] = positionals;
    const days = Number(values.days);
    if (
      !(isOpsEnvironment(environment) && WHOLE_NUMBER.test(values.days)) ||
      extra.length > 0 ||
      days < 1 ||
      days > DAYS_KEPT
    ) {
      return undefined;
    }
    return { environment, days, shouldIncludeTests: values["include-tests"] };
  } catch {
    return undefined;
  }
}

async function runReport(
  task: string,
  print: (options: ReportOptions) => Promise<void>,
): Promise<void> {
  const request = readRequest(process.argv.slice(2));
  if (request === undefined) {
    reportUsage(
      `mise run ${task} production|preview|development [--days 1-${DAYS_KEPT}] [--include-tests]`,
    );
    return;
  }
  const { environment, days, shouldIncludeTests } = request;
  await withOpsDatabase(environment, task, async () => {
    const tests = shouldIncludeTests ? "with" : "without";
    const options = { days, shouldIncludeTests, now: new Date() };
    const first = firstReportDay(options).toISOString().slice(0, DATE_LENGTH);
    console.log(`Since ${first} (UTC), ${tests} test accounts`);
    await print(options);
  });
}

export { runReport };
