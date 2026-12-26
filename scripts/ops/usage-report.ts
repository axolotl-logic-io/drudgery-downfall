import type { ReportOptions } from "#src/server/features/analytics/report-window.ts";
import { readUsageReport } from "#src/server/features/analytics/usage-report-reads.ts";
import { runReport } from "./report-command.ts";
import { printSection } from "./table.ts";

async function printUsageReport(options: ReportOptions): Promise<void> {
  const { activeAccounts, actions, pages, fights } =
    await readUsageReport(options);
  console.log(`Active accounts: ${activeAccounts}`);
  printSection(
    "Actions",
    ["Action", "Saved", "Refused", "Failed", "Abandoned", "Accounts"],
    actions.map((row) => [
      row.action,
      row.saved,
      row.refused,
      row.failed,
      row.abandoned,
      row.accounts,
    ]),
  );
  printSection(
    "Pages",
    ["Page", "Views", "Accounts"],
    pages.map(({ route, views, accounts }) => [route, views, accounts]),
  );
  printSection(
    "Fights",
    ["Monster", "Fights", "Slain", "Defeated", "Fled", "Accounts"],
    fights.map((row) => [
      row.monster,
      row.fights,
      row.slain,
      row.defeated,
      row.fled,
      row.accounts,
    ]),
  );
}

await runReport("usage-report", printUsageReport);
