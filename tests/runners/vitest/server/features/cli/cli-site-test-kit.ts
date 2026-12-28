import {
  createServer,
  type IncomingMessage,
  type Server,
  type ServerResponse,
} from "node:http";
import { join } from "node:path";
import { text } from "node:stream/consumers";
import { NextRequest } from "next/server";
import { afterAll, beforeAll, beforeEach, vi } from "vitest";
import { formOf } from "#tests/runners/vitest/server/shared/form-test-kit.ts";
import { redirectOf } from "#tests/runners/vitest/server/shared/navigation-test-kit.ts";
import {
  sessionCookies,
  signIn,
} from "#tests/runners/vitest/server/shared/session-test-kit.ts";
import {
  type Printed,
  runTyped,
} from "#tests/runners/vitest/shared/program-test-kit.ts";
import { requireTestCondition } from "#tests/shared/condition-test-kit.ts";
import { scratchDirectory } from "#tests/shared/scratch-directory.mts";
import { answerCliAction } from "@/actions/features/accounts/cli-actions.ts";
import { GET as readAccount } from "@/app/api/cli/account/route.ts";
import { GET as readError } from "@/app/api/cli/analytics/errors/[groupId]/route.ts";
import { GET as readExport } from "@/app/api/cli/analytics/export/route.ts";
import { GET as readHealth } from "@/app/api/cli/analytics/health/route.ts";
import { GET as readUsage } from "@/app/api/cli/analytics/usage/route.ts";
import {
  POST as answerPost,
  GET as startApproval,
} from "@/app/api/cli/auth/[...path]/route.ts";
import { GET as readFeedbackExport } from "@/app/api/cli/feedback/export/route.ts";
import { GET as readFeedback } from "@/app/api/cli/feedback/route.ts";
import { ACCOUNT_COMMANDS } from "@/cli/drudgery/features/accounts/commands.ts";
import {
  keepSignIn,
  signInWithBrowser,
} from "@/cli/drudgery/features/accounts/sign-in.ts";
import { ANALYTICS_COMMANDS } from "@/cli/drudgery/features/analytics/commands.ts";
import { FEEDBACK_COMMANDS } from "@/cli/drudgery/features/feedback/commands.ts";
import type { SignIn } from "@/cli/drudgery/shared/saved-sign-in.ts";
import { settingsFolder } from "@/cli/drudgery/shared/settings.ts";
import type { User } from "@/domain/features/accounts/user.ts";
import {
  CLI_ACCOUNT_PATH,
  CLI_ANSWER_FIELD,
  CLI_ANSWERS,
  CLI_APPROVAL_COOKIE,
  CLI_AUTH_PATH,
  CLI_ERRORS_PATH,
  CLI_EXPORT_PATH,
  CLI_FEEDBACK_EXPORT_PATH,
  CLI_FEEDBACK_PATH,
  CLI_HEALTH_PATH,
  CLI_REQUEST_FIELD,
  CLI_USAGE_PATH,
} from "@/shared/constants/cli.ts";

type CliAnswer = keyof typeof CLI_ANSWERS;

const GETS: Readonly<Record<string, (request: Request) => Promise<Response>>> =
  {
    [CLI_ACCOUNT_PATH]: readAccount,
    [CLI_EXPORT_PATH]: readExport,
    [CLI_FEEDBACK_EXPORT_PATH]: readFeedbackExport,
    [CLI_FEEDBACK_PATH]: readFeedback,
    [CLI_HEALTH_PATH]: readHealth,
    [CLI_USAGE_PATH]: readUsage,
  };

function lastPart(path: string): string {
  return path.slice(path.lastIndexOf("/") + 1);
}

async function answerTo(request: NextRequest): Promise<Response> {
  const { pathname } = request.nextUrl;
  if (pathname.startsWith(`${CLI_AUTH_PATH}/`)) {
    const path = pathname.slice(CLI_AUTH_PATH.length + 1).split("/");
    return request.method === "POST"
      ? await answerPost(request, { params: Promise.resolve({ path }) })
      : await startApproval(request);
  }
  if (pathname.startsWith(`${CLI_ERRORS_PATH}/`)) {
    const groupId = lastPart(pathname);
    return await readError(request, { params: Promise.resolve({ groupId }) });
  }
  const get = GETS[pathname];
  return get === undefined
    ? new Response(null, { status: 404 })
    : await get(request);
}

async function requestFrom(
  origin: string,
  incoming: IncomingMessage,
): Promise<NextRequest> {
  const { headers, method = "GET", url = "/" } = incoming;
  const sent = new Headers();
  for (const [name, value] of Object.entries(headers)) {
    if (typeof value === "string") {
      sent.set(name, value);
    }
  }
  const body = await text(incoming);
  return new NextRequest(new URL(url, origin), {
    method,
    headers: sent,
    ...(body === "" ? {} : { body }),
  });
}

async function answerOver(
  origin: string,
  incoming: IncomingMessage,
  outgoing: ServerResponse,
): Promise<void> {
  const response = await answerTo(await requestFrom(origin, incoming));
  const body = Buffer.from(await response.arrayBuffer());
  outgoing.writeHead(response.status, [...response.headers].flat());
  outgoing.end(body);
}

async function listen(server: Server): Promise<string> {
  await new Promise<void>((resolve) => {
    server.listen(0, "127.0.0.1", resolve);
  });
  const address = server.address();
  requireTestCondition(
    address !== null && typeof address === "object",
    "The test site has no port",
  );
  return `http://127.0.0.1:${address.port}`;
}

/** Serves the site's own CLI routes, and points the CLI at them. */
function withCliSite(): { readonly origin: () => string } {
  let origin = "";
  const server = createServer((incoming, outgoing) => {
    answerOver(origin, incoming, outgoing).catch((error: unknown) => {
      outgoing.destroy(error instanceof Error ? error : undefined);
    });
  });

  beforeAll(async () => {
    origin = await listen(server);
    vi.stubEnv("APP_ORIGIN", origin);
    vi.stubEnv("DRUDGERY_SITE", origin);
  });

  beforeEach(() => {
    vi.stubEnv("XDG_CONFIG_HOME", scratchDirectory("cli-settings"));
  });

  afterAll(() => {
    server.close();
  });

  return { origin: () => origin };
}

function savedSignInFile(): string {
  return join(settingsFolder(), "sign-in.json");
}

/** Opens the address as the browser would, and keeps the site's cookie. */
async function openInBrowser(address: string): Promise<string> {
  const response = await fetch(address, { redirect: "manual" });
  const [cookie = ""] = response.headers.getSetCookie();
  const value = decodeURIComponent(
    cookie.slice(cookie.indexOf("=") + 1).split(";")[0] ?? "",
  );
  (await sessionCookies()).set(CLI_APPROVAL_COOKIE, value);
  return response.headers.get("location") ?? "";
}

/** Answers the page in the browser. The test session is the browser's. */
async function answerInBrowser(
  address: string,
  answer: CliAnswer = "approve",
): Promise<void> {
  await openInBrowser(address);
  const request = (await sessionCookies()).get(CLI_APPROVAL_COOKIE)?.value;
  const back = await redirectOf(() =>
    answerCliAction(
      { kind: "idle" },
      formOf({
        [CLI_REQUEST_FIELD]: request ?? "",
        [CLI_ANSWER_FIELD]: CLI_ANSWERS[answer],
      }),
    ),
  );
  await fetch(back);
}

/** Runs a browser sign-in, and does this with the address that it shows. */
async function signInThrough(
  origin: string,
  answer: (address: string) => Promise<void>,
): Promise<SignIn> {
  const shown = Promise.withResolvers<string>();
  const [signedIn] = await Promise.all([
    signInWithBrowser(origin, shown.resolve),
    shown.promise.then(answer),
  ]);
  return signedIn;
}

/** Signs this account in to the CLI, and saves the sign-in. */
async function signInToCli(origin: string, user: User): Promise<SignIn> {
  await signIn(user);
  const signedIn = await signInThrough(origin, answerInBrowser);
  await keepSignIn(origin, signedIn);
  return signedIn;
}

/** Runs what a person types, and returns what the command prints. */
function drudgery(...args: readonly string[]): Promise<Printed> {
  return runTyped(
    [...ACCOUNT_COMMANDS, ...ANALYTICS_COMMANDS, ...FEEDBACK_COMMANDS],
    args,
  );
}

export {
  answerInBrowser,
  drudgery,
  openInBrowser,
  savedSignInFile,
  signInThrough,
  signInToCli,
  withCliSite,
};
