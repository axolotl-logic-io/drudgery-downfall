import {
  type Command,
  command,
  commandGroup,
  type Parser,
} from "#src/cli/drudgery/base/command.ts";
import { errorDetails } from "#src/cli/drudgery/features/analytics/error-details.ts";
import { health } from "#src/cli/drudgery/features/analytics/health.ts";
import {
  PERIOD_OPTION,
  REPORT_OPTIONS,
} from "#src/cli/drudgery/features/analytics/report-options.ts";
import { usage } from "#src/cli/drudgery/features/analytics/usage.ts";
import {
  type ExportChoices,
  OUTPUT_OPTION,
  saveExport,
} from "#src/cli/drudgery/shared/save-export.ts";
import { CLI_EXPORT_PATH } from "#src/shared/constants/cli.ts";

interface ErrorChoice {
  readonly GROUP_ID: string;
}

const ANALYTICS_COMMANDS: readonly Command[] = [
  commandGroup({
    command: "analytics",
    describe: "Save or read analytics",
    commands: [
      command({
        command: "export",
        describe:
          "Save the actions, page views, page speeds, and errors stored for your account",
        builder: (parser: Parser) =>
          parser.options({
            all: {
              type: "boolean",
              describe: "Save everyone's analytics records. Admins only",
            },
            output: OUTPUT_OPTION,
          }),
        run: (typed: ExportChoices) =>
          saveExport({ subject: "analytics", path: CLI_EXPORT_PATH }, typed),
      }),
      command({
        command: "health",
        describe: "Show errors, failed actions, and slow pages. Admins only",
        builder: (parser: Parser) => parser.options(REPORT_OPTIONS),
        run: health,
      }),
      command({
        command: "error <GROUP_ID>",
        describe: "Show one error and when it last happened. Admins only",
        builder: (parser: Parser) =>
          parser.positional("GROUP_ID", {
            type: "string",
            demandOption: true,
            describe: "An ID that drudgery analytics health lists",
          }),
        run: ({ GROUP_ID: groupId }: ErrorChoice) => errorDetails(groupId),
      }),
      command({
        command: "usage",
        describe:
          "Show active accounts, actions, pages, and fights. Admins only",
        builder: (parser: Parser) =>
          parser.options({ ...REPORT_OPTIONS, period: PERIOD_OPTION }),
        run: usage,
      }),
    ],
  }),
];

export { ANALYTICS_COMMANDS };
