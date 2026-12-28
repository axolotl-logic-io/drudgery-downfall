import {
  type Command,
  type CommandAnswer,
  command,
  noOptions,
  type Parser,
} from "#src/cli/drudgery/base/command.ts";
import { openBrowser } from "#src/cli/drudgery/base/open-browser.ts";
import { printNote } from "#src/cli/drudgery/base/output.ts";
import {
  keepSignIn,
  type SignedOut,
  signInWithBrowser,
  signInWithCode,
  signOut,
} from "#src/cli/drudgery/features/accounts/sign-in.ts";
import { siteOrigin } from "#src/cli/drudgery/shared/settings.ts";
import { readSite } from "#src/cli/drudgery/shared/site-requests.ts";
import {
  CLI_ACCOUNT,
  type CliAccount,
} from "#src/domain/features/accounts/cli-account.ts";
import { CLI_ACCOUNT_PATH, CLI_DAYS } from "#src/shared/constants/cli.ts";

interface LoginChoice {
  readonly device: boolean | undefined;
}

const SIGNED_OUT_WORDS: Readonly<Record<SignedOut, string>> = {
  "not-signed-in": "You weren't signed in.",
  "signed-out": "You're signed out.",
  "site-not-told": `You're signed out on this computer. The site couldn't be told, so the sign-in ends there after ${CLI_DAYS} days. To end it now, choose Sign out everywhere in Settings.`,
};

function readAccount(): Promise<CliAccount> {
  return readSite(CLI_ACCOUNT, { path: CLI_ACCOUNT_PATH });
}

function accountText({ name, email, isAdmin }: CliAccount): string {
  const person = name === null ? email : `${name} (${email})`;
  return isAdmin ? `${person}, admin` : person;
}

function showInBrowser(address: string): void {
  printNote(`Answer in your browser. If it doesn't open, go to:\n${address}`);
  openBrowser(address);
}

function showCode(address: string, code = ""): void {
  printNote(
    `In any browser, go to:\n${address}\nThen enter this code: ${code}`,
  );
}

async function login(shouldUseCode: boolean): Promise<CommandAnswer> {
  const origin = siteOrigin();
  const signIn = shouldUseCode
    ? await signInWithCode(origin, showCode)
    : await signInWithBrowser(origin, showInBrowser);
  await keepSignIn(origin, signIn);
  const account = await readAccount();
  return { text: `Signed in as ${accountText(account)}.`, data: account };
}

async function logout(): Promise<CommandAnswer> {
  const result = await signOut(siteOrigin());
  return { text: SIGNED_OUT_WORDS[result], data: { result } };
}

async function whoami(): Promise<CommandAnswer> {
  const account = await readAccount();
  return { text: accountText(account), data: account };
}

const ACCOUNT_COMMANDS: readonly Command[] = [
  command({
    command: "login",
    describe: "Sign in",
    builder: (parser: Parser) =>
      parser.option("device", {
        type: "boolean",
        describe: "Show a code to enter in a browser elsewhere",
      }),
    run: ({ device }: LoginChoice) => login(device === true),
  }),
  command({
    command: "logout",
    describe: "Sign out",
    builder: noOptions,
    run: logout,
  }),
  command({
    command: "whoami",
    describe: "Show which account is signed in",
    builder: noOptions,
    run: whoami,
  }),
];

export { ACCOUNT_COMMANDS };
