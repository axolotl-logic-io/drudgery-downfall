import {
  type HealthReport,
  readHealthReport,
} from "#src/server/features/analytics/health-report-reads.ts";
import type { ReportOptions } from "#src/server/features/analytics/report-window.ts";
import { runReport } from "./report-command.ts";
import { printSection } from "./table.ts";

const MESSAGE_SHOWN = 60;
const CLS_DIGITS = 2;

function shortened(message: string): string {
  const oneLine = message.replaceAll(/\s+/gu, " ");
  return oneLine.length > MESSAGE_SHOWN
    ? `${oneLine.slice(0, MESSAGE_SHOWN)}...`
    : oneLine;
}

function printErrors(
  title: string,
  errors: HealthReport["signedInErrors"],
): void {
  printSection(
    title,
    [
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

async function printHealthReport(options: ReportOptions): Promise<void> {
  const { signedInErrors, signedOutErrors, failedActions, slowPages } =
    await readHealthReport(options);
  printErrors("Errors from signed-in accounts", signedInErrors);
  printErrors(
    "Errors while signed out, which can include your own testing",
    signedOutErrors,
  );
  printSection(
    "Failed actions",
    ["Action", "Reason", "Count", "Accounts"],
    failedActions.map(({ action, reason, count, accounts }) => [
      action,
      reason ?? "-",
      count,
      accounts,
    ]),
  );
  printSection(
    "Slow pages: at least a quarter of loads took this long or longer",
    ["Page", "Measure", "Took", "Good up to", "Loads"],
    slowPages.map(({ route, metric, value, limit, loads }) => [
      route,
      metric,
      measured(metric, value),
      measured(metric, limit),
      loads,
    ]),
  );
}

await runReport("health-report", printHealthReport);
