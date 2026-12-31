import type { Argv } from "yargs";
import {
  type Command,
  type CommonOptions,
  command,
  commandGroup,
  type Parser,
} from "@/cli/base/command.ts";
import {
  type AccountFlag,
  ADMIN_FLAG,
  PRIORITIZE_FLAG,
  setFlag,
  TEST_FLAG,
} from "@/cli/drudgery-ops/features/accounts/account-flags.ts";
import { deleteTracking } from "@/cli/drudgery-ops/features/accounts/delete-tracking.ts";
import { type Environment, withEnvironment } from "@/cli/drudgery-ops/shared/environments.ts";

function withAccount(
  parser: Parser,
): Argv<CommonOptions & { readonly ENVIRONMENT: Environment; readonly EMAIL: string }> {
  return withEnvironment(parser).positional("EMAIL", {
    type: "string",
    demandOption: true,
    describe: "The account's address",
  });
}

interface FlagTexts {
  readonly word: string;
  readonly describe: string;
  readonly off: string;
}

function flagCommand(flag: AccountFlag, { word, describe, off }: FlagTexts): Command {
  return command({
    command: `${word} <ENVIRONMENT> <EMAIL>`,
    describe,
    builder: (parser: Parser) =>
      withAccount(parser).option("off", { type: "boolean", describe: off }),
    run: ({ ENVIRONMENT: environment, EMAIL: email, off: isOff }) =>
      setFlag(flag, { environment, email }, isOff !== true),
  });
}

const ACCOUNT_COMMANDS: readonly Command[] = [
  commandGroup({
    command: "accounts",
    describe: "Change an account in a deployed environment",
    commands: [
      flagCommand(ADMIN_FLAG, {
        word: "admin",
        describe: "Let an account read and export everyone's analytics records",
        off: "Stop the account from reading everyone's records",
      }),
      flagCommand(TEST_FLAG, {
        word: "test",
        describe: "Mark a test account, so that reports and totals leave it out",
        off: "Count the account again",
      }),
      flagCommand(PRIORITIZE_FLAG, {
        word: "prioritize",
        describe:
          "Turn on Prioritize for an account. People can also do this for themselves in Settings",
        off: "Turn Prioritize off again",
      }),
      command({
        command: "delete-tracking <ENVIRONMENT> <EMAIL>",
        describe:
          "Count an account's analytics and error rows, ask, and then delete them. The account stays",
        builder: withAccount,
        run: ({ ENVIRONMENT: environment, EMAIL: email }) => deleteTracking({ environment, email }),
      }),
    ],
  }),
];

export { ACCOUNT_COMMANDS };
