import { randomUUID } from "node:crypto";
import messages from "#messages/en.json" with { type: "json" };

type SmokeFetch = (url: string, init: RequestInit) => Promise<Response>;

const OK = 200;
const TEMPORARY_REDIRECT = 307;
const REQUEST_TIMEOUT_MS = 30_000;
const NON_PAGE_CONTENT =
  /<!--[\s\S]*?-->|<script\b[^>]*>[\s\S]*?<\/script\s*>|<style\b[^>]*>[\s\S]*?<\/style\s*>/giu;
const ANCHOR = /<a\b(?<attributes>[^>]*)>(?<label>[\s\S]*?)<\/a\s*>/giu;
const LOGIN_HREF = /(?:^|\s)href\s*=\s*(?:"\/login"|'\/login')(?=\s|$)/u;

function htmlText(text: string): string {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#x27;");
}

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
  const body = (await response.text()).replaceAll(NON_PAGE_CONTENT, "");
  if (!body.includes(htmlText(explanation))) {
    return `the page does not contain "${explanation}"`;
  }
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
      checkSignUpPage(
        response,
        messages.signup.intro,
        messages.signup.signInLink,
      ),
  },
  { name: "GET /", path: "/", check: checkHome },
];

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

async function releaseBody(response: Response): Promise<void> {
  if (!response.bodyUsed) {
    await response.body?.cancel();
  }
}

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
