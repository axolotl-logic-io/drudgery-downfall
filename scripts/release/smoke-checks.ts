// The release and preview workflows' smoke test: a few
// signed-out requests to the live site that show the new build is serving and,
// unless the caller leaves that check out, can read its database.
// Only signed-out GET requests, so it never writes to the database.
// Node runs it directly and can't read the @/ alias, so it imports from src/
// with #src/.

import { randomUUID } from "node:crypto";
import { SIGNUP_COPY } from "#src/copy/features/accounts/signup.ts";

// The part of fetch the checks use, so a test can pass a fake.
type SmokeFetch = (url: string, init: RequestInit) => Promise<Response>;

const OK = 200;
const TEMPORARY_REDIRECT = 307;
const REQUEST_TIMEOUT_MS = 30_000;
const NON_PAGE_CONTENT =
  /<!--[\s\S]*?-->|<script\b[^>]*>[\s\S]*?<\/script\s*>|<style\b[^>]*>[\s\S]*?<\/style\s*>/giu;
const ANCHOR = /<a\b(?<attributes>[^>]*)>(?<label>[\s\S]*?)<\/a\s*>/giu;
const LOGIN_HREF = /(?:^|\s)href\s*=\s*(?:"\/login"|'\/login')(?=\s|$)/u;

// React escapes text in the server-rendered HTML, including shared copy.
function htmlText(text: string): string {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#x27;");
}

// One request and what its answer must be: the check returns undefined if
// the answer passes, or what was wrong with it.
interface SmokeCheck {
  readonly name: string;
  readonly path: string;
  readonly check: (
    response: Response,
    baseUrl: string,
  ) => Promise<string | undefined> | string | undefined;
}

function statusProblem(
  response: Response,
  expected: number,
): string | undefined {
  if (response.status === expected) {
    return undefined;
  }
  return `answered ${response.status}, expected ${expected}`;
}

function checkOk(response: Response): string | undefined {
  return statusProblem(response, OK);
}

function checkMaterialTexture(response: Response): string | undefined {
  const problem = statusProblem(response, OK);
  if (problem !== undefined) {
    return problem;
  }
  if (response.headers.get("content-type")?.includes("image/webp")) {
    return undefined;
  }
  return "expected a WebP image";
}

async function checkSignUpPage(
  response: Response,
  explanation: string,
  signIn: string,
): Promise<string | undefined> {
  const problem = statusProblem(response, OK);
  if (problem !== undefined) {
    return problem;
  }
  // Serialized data, styles and comments do not provide page UI, even
  // when they contain the same copy or markup as the expected elements.
  const body = (await response.text()).replaceAll(NON_PAGE_CONTENT, "");
  if (!body.includes(htmlText(explanation))) {
    return `the page does not contain "${explanation}"`;
  }
  // Check the label and destination on the same anchor, not independent
  // occurrences (for example in Next's serialized component payload).
  for (const { groups } of body.matchAll(ANCHOR)) {
    const { attributes, label } = groups ?? {};
    if (
      LOGIN_HREF.test(attributes ?? "") &&
      label?.trim() === htmlText(signIn)
    ) {
      return undefined;
    }
  }
  return `the page does not offer a "${signIn}" link to /login`;
}

function checkHome(response: Response, baseUrl: string): string | undefined {
  const problem = statusProblem(response, TEMPORARY_REDIRECT);
  if (problem !== undefined) {
    return problem;
  }
  const location = response.headers.get("location");
  if (location === null) {
    return "redirected with no Location header";
  }
  if (new URL(location, baseUrl).pathname === "/login") {
    return undefined;
  }
  return `redirected to ${location}, expected /login`;
}

const CHECKS: readonly SmokeCheck[] = [
  { name: "GET /login", path: "/login", check: checkOk },
  {
    name: "GET /textures/cloth.webp",
    path: "/textures/cloth.webp",
    check: checkMaterialTexture,
  },
  {
    name: "GET /signup",
    path: "/signup",
    check: (response: Response): Promise<string | undefined> =>
      checkSignUpPage(response, SIGNUP_COPY.intro, SIGNUP_COPY.signInLink),
  },
  { name: "GET /", path: "/", check: checkHome },
];

// The site looks for the timer in its database before it answers that this
// new account has none.
const DATABASE_CHECK: SmokeCheck = {
  name: "GET /api/timer/[account]",
  path: `/api/timer/${randomUUID()}`,
  check: checkOk,
};

function describeError(error: unknown): string {
  if (error instanceof Error) {
    return error.message;
  }
  return String(error);
}

// Most checks read only the status and headers. A body left unread keeps
// its connection open, which can hold the command past its last check, so
// each one is cancelled once its check is done.
async function releaseBody(response: Response): Promise<void> {
  if (!response.bodyUsed) {
    await response.body?.cancel();
  }
}

// Redirects are checked as responses in their own right.
async function smokeFailure(
  baseUrl: string,
  fetchFn: SmokeFetch,
  { name, path, check }: SmokeCheck,
): Promise<string | undefined> {
  const url = new URL(path, baseUrl).href;
  try {
    const response = await fetchFn(url, {
      redirect: "manual",
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
    try {
      const problem = await check(response, baseUrl);
      if (problem !== undefined) {
        return `${name}: ${problem}`;
      }
      return undefined;
    } finally {
      await releaseBody(response);
    }
  } catch (error) {
    return `${name}: request failed: ${describeError(error)}`;
  }
}

// The live site receives one smoke check at a time, including body reads.
async function smokeChecks(
  baseUrl: string,
  fetchFn: SmokeFetch,
  hasDatabase = true,
): Promise<string[]> {
  const checks = hasDatabase ? [...CHECKS, DATABASE_CHECK] : CHECKS;
  const failures = await Array.fromAsync(checks, (check) =>
    smokeFailure(baseUrl, fetchFn, check),
  );
  return failures.filter((failure) => failure !== undefined);
}

// Vercel's Deployment Protection answers a preview URL with a redirect to its
// login unless the request carries the project's automation bypass secret.
// Without a secret, requests go out unchanged.
function withProtectionBypass(
  fetchFn: SmokeFetch,
  secret: string | undefined,
): SmokeFetch {
  if (secret === undefined || secret === "") {
    return fetchFn;
  }
  return (url: string, init: RequestInit): Promise<Response> => {
    const headers = new Headers(init.headers);
    headers.set("x-vercel-protection-bypass", secret);
    return fetchFn(url, { ...init, headers });
  };
}

export { smokeChecks, withProtectionBypass };
