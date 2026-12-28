import {
  type Command,
  command,
  commandGroup,
  type Parser,
} from "#src/cli/drudgery/base/command.ts";
import { REPORT_OPTIONS } from "#src/cli/drudgery/features/analytics/report-options.ts";
import {
  type FeedbackChoices,
  printFeedback,
} from "#src/cli/drudgery/features/feedback/read-feedback.ts";
import {
  type ExportChoices,
  OUTPUT_OPTION,
  saveExport,
} from "#src/cli/drudgery/shared/save-export.ts";
import { CLI_FEEDBACK_EXPORT_PATH } from "#src/shared/constants/cli.ts";

const FEEDBACK_COMMANDS: readonly Command[] = [
  commandGroup({
    command: "feedback",
    describe: "Save or read feedback",
    commands: [
      command({
        command: "export",
        describe: "Save the feedback that you sent while signed in",
        builder: (parser: Parser) =>
          parser.options({
            all: {
              type: "boolean",
              describe: "Save the feedback from everyone. Admins only",
            },
            output: OUTPUT_OPTION,
          }),
        run: (typed: ExportChoices) =>
          saveExport(
            { subject: "feedback", path: CLI_FEEDBACK_EXPORT_PATH },
            typed,
          ),
      }),
      command({
        command: "read",
        describe:
          "Show the feedback that you sent while signed in, newest first",
        builder: (parser: Parser) =>
          parser.options({
            all: {
              type: "boolean",
              describe: "Show the feedback from everyone. Admins only",
            },
            since: {
              type: "string",
              requiresArg: true,
              describe:
                "Start at a date such as 2026-06-01, or this many days ago, such as 30d",
            },
            "include-tests": {
              ...REPORT_OPTIONS["include-tests"],
              implies: "all",
              describe: "With --all, show feedback from test accounts too",
            },
            "exclude-admins": {
              ...REPORT_OPTIONS["exclude-admins"],
              implies: "all",
              describe: "With --all, leave out feedback from admins",
            },
          }),
        run: (typed: FeedbackChoices) => printFeedback(typed),
      }),
    ],
  }),
];

export { FEEDBACK_COMMANDS };
