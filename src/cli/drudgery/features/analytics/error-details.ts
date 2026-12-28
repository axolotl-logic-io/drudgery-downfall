import type { CommandAnswer } from "#src/cli/drudgery/base/command.ts";
import { fieldLines, textBlock } from "#src/cli/drudgery/base/field-text.ts";
import { accountText } from "#src/cli/drudgery/features/analytics/report-options.ts";
import {
  type ReadOptions,
  readSite,
} from "#src/cli/drudgery/shared/site-requests.ts";
import {
  ERROR_REPORT,
  type ErrorOccurrence,
  type ErrorReport,
} from "#src/domain/features/analytics/reports.ts";
import { CLI_ERRORS_PATH } from "#src/shared/constants/cli.ts";

function block(name: string, value: unknown): readonly string[] {
  if (value === null || value === undefined) {
    return [];
  }
  const text =
    typeof value === "string" ? value : JSON.stringify(value, null, 2);
  return [textBlock(name, text)];
}

function occurrenceText(occurrence: ErrorOccurrence): string {
  return [
    fieldLines([
      ["At", occurrence.at],
      ["Account", accountText(occurrence)],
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

async function readError(
  groupId: string,
  options?: ReadOptions,
): Promise<ErrorReport> {
  return await readSite(ERROR_REPORT, {
    ...options,
    path: `${CLI_ERRORS_PATH}/${encodeURIComponent(groupId)}`,
    words: {
      "not-found":
        "There is no error with this ID. To list the IDs, run: drudgery analytics health",
    },
  });
}

async function errorDetails(groupId: string): Promise<CommandAnswer> {
  const report = await readError(groupId);
  return { text: errorText(report), data: report };
}

export { errorDetails, errorText, readError };
