import { type Cell, sectionText } from "@/cli/base/table.ts";
import type { CommandAnswer } from "@/cli/drudgery/base/command.ts";
import { readUsage } from "@/cli/shared/read-usage.ts";
import {
  type ReportChoices,
  reportHeading,
} from "@/cli/shared/report-choices.ts";
import type { UseReport } from "@/domain/features/analytics/reports.ts";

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

async function usage(typed: ReportChoices): Promise<CommandAnswer> {
  const report = await readUsage(typed);
  return {
    text: `${reportHeading(report.since, typed)}\n\n${usageText(report)}`,
    data: report,
  };
}

export { usage };
