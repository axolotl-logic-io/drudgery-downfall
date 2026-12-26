import type { Command, CommandInput } from "#src/cli/base/command.ts";
import { exportOptions, saveExport } from "#src/cli/shared/save-export.ts";
import { CLI_FEEDBACK_EXPORT_PATH } from "#src/shared/constants/cli.ts";

const FEEDBACK_COMMANDS: readonly Command[] = [
  {
    name: "feedback export",
    help: "Save the feedback that you sent while signed in",
    options: exportOptions("Save the feedback from everyone. Admins only"),
    run: (input: CommandInput) =>
      saveExport(
        { subject: "feedback", path: CLI_FEEDBACK_EXPORT_PATH },
        input,
      ),
  },
];

export { FEEDBACK_COMMANDS };
