import { cleanLine } from "#src/cli/base/clean-text.ts";
import type { CommandAnswer, CommandInput } from "#src/cli/base/command.ts";
import { readSite } from "#src/cli/shared/site-requests.ts";
import {
  ERROR_REPORT,
  type ErrorOccurrence,
  type ErrorReport,
} from "#src/domain/features/analytics/reports.ts";
import { CLI_ERRORS_PATH } from "#src/shared/constants/cli.ts";

// A value on its own line can't pass for another field.
function fieldLines(
  fields: readonly (readonly [name: string, value: number | string | null])[],
): string {
  return fields
    .filter(([, value]) => value !== null)
    .map(([name, value]) => `${name}: ${cleanLine(String(value))}`)
    .join("\n");
}

function block(name: string, value: unknown): readonly string[] {
  if (value === null || value === undefined) {
    return [];
  }
  const text =
    typeof value === "string" ? value : JSON.stringify(value, null, 2);
  return [`${name}:\n${text.replaceAll(/^/gmu, "  ")}`];
}

function occurrenceText(occurrence: ErrorOccurrence): string {
  const account = occurrence.isTestAccount
    ? `${occurrence.userId ?? "-"} (test account)`
    : (occurrence.userId ?? "signed out");
  return [
    fieldLines([
      ["At", occurrence.at],
      ["Account", account],
      ["Page", occurrence.route],
      ["Version", occurrence.release],
      ["Browser", occurrence.browser],
      ["Device", occurrence.device],
      ["Digest", occurrence.digest],
      ["Count", occurrence.count],
    ]),
    ...block("Stack", occurrence.stack),
    ...block("Details", occurrence.details),
    ...block("Steps before it", occurrence.breadcrumbs),
  ].join("\n");
}

function errorText(report: ErrorReport): string {
  return [
    fieldLines([
      ["Error", report.name],
      ["Message", report.message],
      ["Where", report.operation],
      ["Source", report.source],
      ["First seen", report.firstSeenAt],
      ["Last seen", report.lastSeenAt],
      ["Count", report.count],
      ["Accounts", report.accounts],
    ]),
    ...report.latest.map(occurrenceText),
  ].join("\n\n");
}

async function errorDetails({
  argument,
}: CommandInput): Promise<CommandAnswer> {
  const report = await readSite(ERROR_REPORT, {
    path: `${CLI_ERRORS_PATH}/${encodeURIComponent(argument)}`,
    words: {
      "not-found":
        "There is no error with this ID. To list the IDs, run: drudgery analytics health",
    },
  });
  return { text: errorText(report), data: report };
}

export { errorDetails };
