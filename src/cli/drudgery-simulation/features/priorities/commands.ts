import { type Command, command, noOptions } from "@/cli/base/command.ts";
import { prioritize } from "@/cli/drudgery-simulation/features/priorities/prioritize.ts";

const PRIORITY_COMMANDS: readonly Command[] = [
  command({
    command: "prioritize",
    describe:
      "Show how many comparisons Prioritize needs, and how good its ranking is",
    builder: noOptions,
    run: prioritize,
  }),
];

export { PRIORITY_COMMANDS };
