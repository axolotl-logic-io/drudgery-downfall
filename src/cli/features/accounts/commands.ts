import type {
  Command,
  CommandAnswer,
  CommandInput,
} from "#src/cli/base/command.ts";
import { openBrowser } from "#src/cli/base/open-browser.ts";
import { printNote } from "#src/cli/base/output.ts";
import {
  keepSignIn,
  type SignedOut,
  signInWithBrowser,
  signInWithCode,
  signOut,
} from "#src/cli/features/accounts/sign-in.ts";
import { siteOrigin } from "#src/cli/shared/settings.ts";
import { readSite } from "#src/cli/shared/site-requests.ts";
import {
  CLI_ACCOUNT,
  type CliAccount,
} from "#src/domain/features/accounts/cli-account.ts";
import { CLI_ACCOUNT_PATH, CLI_DAYS } from "#src/shared/constants/cli.ts";

const DEVICE = "device";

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

async function login({ flags }: CommandInput): Promise<CommandAnswer> {
  const origin = siteOrigin();
  const signIn = flags.has(DEVICE)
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
  {
    name: "login",
    help: "Sign in",
    options: [
      { name: DEVICE, help: "Show a code to enter in a browser elsewhere" },
    ],
    run: login,
  },
  { name: "logout", help: "Sign out", run: logout },
  { name: "whoami", help: "Show which account is signed in", run: whoami },
];

export { ACCOUNT_COMMANDS };
