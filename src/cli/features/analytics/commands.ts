import type { Command, CommandInput } from "#src/cli/base/command.ts";
import { errorDetails } from "#src/cli/features/analytics/error-details.ts";
import { health } from "#src/cli/features/analytics/health.ts";
import {
  PERIOD_OPTION,
  SINCE_OPTION,
  TESTS_OPTION,
} from "#src/cli/features/analytics/report-options.ts";
import { usage } from "#src/cli/features/analytics/usage.ts";
import { exportOptions, saveExport } from "#src/cli/shared/save-export.ts";
import { CLI_EXPORT_PATH } from "#src/shared/constants/cli.ts";

const ANALYTICS_COMMANDS: readonly Command[] = [
  {
    name: "analytics export",
    help: "Save the actions, page views, page speeds, and errors stored for your account",
    options: exportOptions("Save everyone's analytics records. Admins only"),
    run: (input: CommandInput) =>
      saveExport({ subject: "analytics", path: CLI_EXPORT_PATH }, input),
  },
  {
    name: "analytics health",
    help: "Show errors, failed actions, and slow pages. Admins only",
    options: [SINCE_OPTION, TESTS_OPTION],
    run: health,
  },
  {
    name: "analytics error",
    argument: "GROUP_ID",
    help: "Show one error and when it last happened. Admins only",
    run: errorDetails,
  },
  {
    name: "analytics usage",
    help: "Show active accounts, actions, pages, and fights. Admins only",
    options: [SINCE_OPTION, PERIOD_OPTION, TESTS_OPTION],
    run: usage,
  },
];

export { ANALYTICS_COMMANDS };
