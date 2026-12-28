import process from "node:process";
import { render } from "ink";
import { CommandError } from "#src/cli/drudgery/base/command.ts";
import {
  parseTyped,
  programParser,
  withHelp,
} from "#src/cli/drudgery/base/command-line.ts";
import { explainFailure } from "#src/cli/drudgery/base/explain-failure.ts";
import { REPORT_OPTIONS } from "#src/cli/drudgery/features/analytics/report-options.ts";
import { siteOrigin } from "#src/cli/drudgery/shared/settings.ts";
import { Dashboard } from "#src/cli/drudgery-dashboard/features/analytics/dashboard.tsx";
import {
  RANGE_NAMES,
  type Range,
} from "#src/cli/drudgery-dashboard/features/analytics/reports.ts";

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
        "include-tests": REPORT_OPTIONS["include-tests"],
        "exclude-admins": REPORT_OPTIONS["exclude-admins"],
      });
    const typed = await parseTyped(withHelp(parser), args);
    if (typed === undefined) {
      return;
    }
    const { host } = new URL(siteOrigin());
    if (!(process.stdin.isTTY && process.stdout.isTTY)) {
      throw new CommandError(NO_TERMINAL);
    }
    const start = {
      since: typed.since,
      includeTests: typed.includeTests === true,
      excludeAdmins: typed.excludeAdmins === true,
    };
    await render(<Dashboard site={host} start={start} />, {
      alternateScreen: true,
      // Ink would otherwise draw only the last screen where CI is set.
      interactive: true,
    }).waitUntilExit();
  });
}

export { runDashboard };
