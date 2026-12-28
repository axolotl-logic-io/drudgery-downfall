import type { CommandAnswer } from "#src/cli/drudgery/base/command.ts";
import { type Cell, sectionText } from "#src/cli/drudgery/base/table.ts";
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
  USE_REPORT,
  type UseReport,
} from "#src/domain/features/analytics/reports.ts";
import { CLI_USAGE_PATH } from "#src/shared/constants/cli.ts";

interface PeriodRow {
  readonly startsOn: string | null;
}

// Without --period, no row has a date, and the table leaves the column out.
function periodSection<Row extends PeriodRow>(
  title: string,
  headings: readonly string[],
  rows: readonly Row[],
  cells: (row: Row) => readonly Cell[],
): string {
  return rows.some(({ startsOn }) => startsOn !== null)
    ? sectionText(
        title,
        ["Starts on", ...headings],
        rows.map((row) => [row.startsOn ?? "-", ...cells(row)]),
      )
    : sectionText(title, headings, rows.map(cells));
}

function usageText(report: UseReport): string {
  return [
    periodSection(
      "Active accounts",
      ["Accounts"],
      report.activeAccounts,
      ({ accounts }) => [accounts],
    ),
    periodSection(
      "Actions",
      ["Action", "Saved", "Refused", "Failed", "Abandoned", "Accounts"],
      report.actions,
      (row) => [
        row.action,
        row.saved,
        row.refused,
        row.failed,
        row.abandoned,
        row.accounts,
      ],
    ),
    periodSection(
      "Pages",
      ["Page", "Views", "Accounts"],
      report.pages,
      ({ route, views, accounts }) => [route, views, accounts],
    ),
    periodSection(
      "Fights",
      ["Monster", "Fights", "Slain", "Defeated", "Fled", "Accounts"],
      report.fights,
      (row) => [
        row.monster,
        row.fights,
        row.slain,
        row.defeated,
        row.fled,
        row.accounts,
      ],
    ),
  ].join("\n\n");
}

async function readUsage(
  choices: ReportChoices,
  options?: ReadOptions,
): Promise<UseReport> {
  return await readSite(USE_REPORT, {
    ...options,
    path: CLI_USAGE_PATH,
    query: reportQuery(choices),
    words: REPORT_PROBLEMS,
  });
}

async function usage(typed: ReportChoices): Promise<CommandAnswer> {
  const report = await readUsage(typed);
  return {
    text: `${reportHeading(report.since, typed)}\n\n${usageText(report)}`,
    data: report,
  };
}

export { readUsage, usage };
