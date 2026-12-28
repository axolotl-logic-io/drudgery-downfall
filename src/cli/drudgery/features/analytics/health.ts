import type { CommandAnswer } from "#src/cli/drudgery/base/command.ts";
import { sectionText } from "#src/cli/drudgery/base/table.ts";
import {
  REPORT_PROBLEMS,
  type ReportChoices,
  reportHeading,
  reportQuery,
} from "#src/cli/drudgery/features/analytics/report-options.ts";
import {
  type ReadOptions,
  readSite,
} from "#src/cli/drudgery/shared/site-requests.ts";
import {
  type ErrorCount,
  HEALTH_REPORT,
  type HealthReport,
} from "#src/domain/features/analytics/reports.ts";
import { CLI_HEALTH_PATH } from "#src/shared/constants/cli.ts";

const MESSAGE_SHOWN = 60;
const CLS_DIGITS = 2;
const SPACES = /\s+/gu;

function shortened(message: string): string {
  const oneLine = message.replaceAll(SPACES, " ");
  return oneLine.length > MESSAGE_SHOWN
    ? `${oneLine.slice(0, MESSAGE_SHOWN)}...`
    : oneLine;
}

function errorsText(title: string, errors: readonly ErrorCount[]): string {
  return sectionText(
    title,
    [
      "ID",
      "Error",
      "Where",
      "Source",
      "Count",
      "Accounts",
      "First seen",
      "New",
      "Message",
    ],
    errors.map((error) => [
      error.id,
      error.name,
      error.operation ?? "-",
      error.source,
      error.count,
      error.accounts,
      error.firstSeen,
      error.isNew ? "new" : "",
      shortened(error.message),
    ]),
  );
}

function measured(metric: string, value: number): string {
  return metric === "CLS"
    ? value.toFixed(CLS_DIGITS)
    : `${Math.round(value)} ms`;
}

function healthText(report: HealthReport): string {
  return [
    errorsText("Errors from signed-in accounts", report.signedInErrors),
    errorsText(
      "Errors while signed out, which can include your own testing",
      report.signedOutErrors,
    ),
    sectionText(
      "Failed actions",
      ["Action", "Reason", "Count", "Accounts"],
      report.failedActions.map(({ action, reason, count, accounts }) => [
        action,
        reason ?? "-",
        count,
        accounts,
      ]),
    ),
    sectionText(
      "Slow pages: at least a quarter of loads took this long or longer",
      ["Page", "Measure", "Took", "Good up to", "Loads"],
      report.slowPages.map(({ route, metric, value, limit, loads }) => [
        route,
        metric,
        measured(metric, value),
        measured(metric, limit),
        loads,
      ]),
    ),
  ].join("\n\n");
}

async function readHealth(
  choices: ReportChoices,
  options?: ReadOptions,
): Promise<HealthReport> {
  return await readSite(HEALTH_REPORT, {
    ...options,
    path: CLI_HEALTH_PATH,
    query: reportQuery(choices),
    words: REPORT_PROBLEMS,
  });
}

async function health(typed: ReportChoices): Promise<CommandAnswer> {
  const report = await readHealth(typed);
  return {
    text: `${reportHeading(report.since, typed)}\n\n${healthText(report)}`,
    data: report,
  };
}

export { health, measured, readHealth };
