import { type Command, command, type Parser } from "@/cli/base/command.ts";
import { signInLink } from "@/cli/drudgery-db/features/sign-in/sign-in-link.ts";
import { DEVELOPER_EMAIL } from "@/cli/drudgery-db/features/sign-in/sign-in-link-token.ts";

const SIGN_IN_COMMANDS: readonly Command[] = [
  command({
    command: "sign-in-link [EMAIL]",
    describe:
      "Print a link that signs in to an account, and make the account if it's missing. Migrates the development database first",
    builder: (parser: Parser) =>
      parser.positional("EMAIL", {
        type: "string",
        describe: `The address to sign in as. Without one, ${DEVELOPER_EMAIL}, which starts with sample data`,
      }),
    run: ({ EMAIL: address }) => signInLink(address),
  }),
];

export { SIGN_IN_COMMANDS };
