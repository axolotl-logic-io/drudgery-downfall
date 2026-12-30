import process from "node:process";
import { render } from "ink";
import { CommandError } from "@/cli/base/command-error.ts";
import { parseTyped, programParser, withHelp } from "@/cli/base/command-line.ts";
import { explainFailure } from "@/cli/base/explain-failure.ts";
import { Dashboard } from "@/cli/drudgery-dashboard/features/analytics/dashboard.tsx";
import { RANGE_NAMES, type Range } from "@/cli/drudgery-dashboard/features/analytics/reports.ts";
import { WHO_OPTIONS } from "@/cli/shared/report-choices.ts";
import { siteOrigin } from "@/cli/shared/settings.ts";

const PROGRAM = "drudgery-dashboard";
const FIRST_RANGE: Range = "7d";
const NO_TERMINAL =
  "The dashboard needs a terminal. To print the same numbers, run: drudgery analytics health, or drudgery analytics usage";

/** Shows the dashboard until the person quits. */
async function runDashboard(args: readonly string[]): Promise<void> {
  await explainFailure(PROGRAM, async () => {
    const parser = programParser(PROGRAM)
      .usage("$0\n\nShow the site's analytics as they change. Admins only")
      .options({
        since: {
          choices: RANGE_NAMES,
          requiresArg: true,
          default: FIRST_RANGE,
          describe: "Start with this many days",
        },
        ...WHO_OPTIONS,
      });
    const typed = await parseTyped(withHelp(parser), args);
    if (typed === undefined) {
      return;
    }
    const { host } = new URL(siteOrigin());
    if (!(process.stdin.isTTY && process.stdout.isTTY)) {
      throw new CommandError(NO_TERMINAL);
    }
    const initialChoices = {
      since: typed.since,
      includeTests: typed.includeTests === true,
      excludeAdmins: typed.excludeAdmins === true,
    };
    await render(<Dashboard site={host} initialChoices={initialChoices} />, {
      alternateScreen: true,
      // Ink would otherwise draw only the last screen where CI is set.
      interactive: true,
    }).waitUntilExit();
  });
}

export { runDashboard };
