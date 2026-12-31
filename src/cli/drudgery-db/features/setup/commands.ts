import { type Command, command, noOptions } from "@/cli/base/command.ts";
import { setUp } from "@/cli/drudgery-db/features/setup/setup.ts";

const SETUP_COMMANDS: readonly Command[] = [
  command({
    command: "setup",
    describe:
      "Prepare this checkout: make its settings, start the database servers, migrate its development database, and install the test browser",
    builder: noOptions,
    run: setUp,
  }),
];

export { SETUP_COMMANDS };
