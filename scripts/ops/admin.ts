import process from "node:process";
import { setAdmin } from "#src/server/features/analytics/admin-writes.ts";
import { runFlagCommand } from "./account-command.ts";

await runFlagCommand(process.argv.slice(2), {
  task: "ops:admin",
  set: setAdmin,
  describe: (isOn: boolean): string =>
    isOn
      ? "can read and export everyone's analytics records"
      : "can read and export only its own analytics records",
});
