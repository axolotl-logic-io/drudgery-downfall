import type { Command } from "#src/cli/base/command.ts";
import { errorDetails } from "#src/cli/features/analytics/error-details.ts";
import {
  ALL,
  exportRecords,
  OUTPUT,
} from "#src/cli/features/analytics/export.ts";
import { health } from "#src/cli/features/analytics/health.ts";
import {
  PERIOD_OPTION,
  SINCE_OPTION,
  TESTS_OPTION,
} from "#src/cli/features/analytics/report-options.ts";
import { usage } from "#src/cli/features/analytics/usage.ts";

const ANALYTICS_COMMANDS: readonly Command[] = [
  {
    name: "analytics export",
    help: "Save the records of how your account used the site",
    options: [
      { name: ALL, help: "Save the records of every account. Admins only" },
      {
        name: OUTPUT,
        value: "FILE",
        help: "Save to this file. The default is a dated name in this folder",
      },
    ],
    run: exportRecords,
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
