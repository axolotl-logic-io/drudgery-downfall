import { type Command, command, commandGroup, noOptions } from "@/cli/base/command.ts";
import { link } from "@/cli/drudgery-ops/features/env/link.ts";
import { pullEnvironment } from "@/cli/drudgery-ops/features/env/pull.ts";
import { THIS_CHECKOUT } from "@/cli/drudgery-ops/features/env/vercel-checkout.ts";
import { settingsFolder, withEnvironment } from "@/cli/drudgery-ops/shared/environments.ts";

const ENV_COMMANDS: readonly Command[] = [
  commandGroup({
    command: "env",
    describe: "Get the settings of a deployed environment from Vercel",
    commands: [
      command({
        command: "link",
        describe:
          "Link this checkout to the site's Vercel project, so that the vercel CLI works without --scope",
        builder: noOptions,
        run: () => link(THIS_CHECKOUT),
      }),
      command({
        command: "pull <ENVIRONMENT>",
        describe:
          "Pull an environment's variables to a private file outside the checkout, and print their names",
        builder: withEnvironment,
        run: ({ ENVIRONMENT: environment }) =>
          pullEnvironment(THIS_CHECKOUT, environment, settingsFolder()),
      }),
    ],
  }),
];

export { ENV_COMMANDS };
