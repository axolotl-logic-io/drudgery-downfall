import process from "node:process";
import { setPrioritize } from "#src/server/features/priorities/prioritize-flag-writes.ts";
import { runFlagCommand } from "./account-command.ts";

await runFlagCommand(process.argv.slice(2), {
  task: "ops:prioritize",
  set: setPrioritize,
  describe: (isOn: boolean): string =>
    isOn ? "has Prioritize on" : "has Prioritize off",
  note: (): string =>
    "Lists that the site has cached can keep their old order for about an hour, or until the account changes something.",
});
