import { HTTP_STATUS } from "@/server/constants/http-status.ts";
import { clientKeyFromHeaders } from "@/server/features/accounts/client-key.ts";
import { linkOrigin } from "@/server/features/accounts/emailed-link.ts";
import {
  countRequest,
  type RateLimit,
} from "@/server/features/accounts/rate-limits.ts";
import { readSmallText } from "@/server/features/analytics/small-json.ts";
import { cliAuth } from "@/server/features/cli/cli-auth.ts";
import { withAppErrors } from "@/server/shared/errors/to-app-error.ts";
import { AppError } from "@/shared/app-error.ts";
import {
  CLI_APPROVAL_COOKIE,
  CLI_APPROVAL_MINUTES,
  CLI_APPROVE_PATH,
  CLI_AUTH_PATH,
  CLI_AUTHORIZE_PATH,
  CLI_CALLBACK_HOST,
  CLI_DEVICE_CODE_PATH,
  CLI_REVOKE_PATH,
  CLI_TOKEN_PATH,
} from "@/shared/constants/cli.ts";
import { SECONDS_PER_MINUTE } from "@/shared/constants/time.ts";

const BODY_MAX_BYTES = 8192;
const FORM_TYPE = "application/x-www-form-urlencoded";
const NO_STORE = { "Cache-Control": "private, no-store" } as const;

const APPROVAL_COOKIE = {
  name: CLI_APPROVAL_COOKIE,
  path: CLI_APPROVE_PATH,
  httpOnly: true,
  secure: true,
  sameSite: "lax",
  maxAge: CLI_APPROVAL_MINUTES * SECONDS_PER_MINUTE,
} as const;

interface AuthRequest {
  /** Other parameters are left out, because the CLI never sends them. */
  readonly parameters: readonly string[];
  readonly limit: RateLimit;
}

const AUTHORIZE: AuthRequest = {
  parameters: [
    "client_id",
    "code_challenge",
    "code_challenge_method",
    "redirect_uri",
    "response_type",
    "scope",
    "state",
  ],
  limit: { requests: 60, windowMinutes: 15 },
};

const POSTS: Readonly<Record<string, AuthRequest>> = {
  // A sign-in with a code asks every five seconds, for up to ten minutes.
  [CLI_TOKEN_PATH]: {
    parameters: [
      "client_id",
      "code",
      "code_verifier",
      "device_code",
      "grant_type",
      "redirect_uri",
      "refresh_token",
    ],
    limit: { requests: 400, windowMinutes: 15 },
  },
  [CLI_REVOKE_PATH]: {
    parameters: ["client_id", "token", "token_type_hint"],
    limit: { requests: 60, windowMinutes: 15 },
  },
  [CLI_DEVICE_CODE_PATH]: {
    parameters: ["client_id", "scope"],
    limit: { requests: 20, windowMinutes: 15 },
  },
};

type Approval =
  | { readonly kind: "ask"; readonly signedQuery: string }
  | { readonly kind: "elsewhere"; readonly url: string }
  | { readonly kind: "refused" };

// OAuth's own error format (RFC 6749, section 5.2).
function oauthError(status: number, error: string): Response {
  return Response.json({ error }, { status, headers: NO_STORE });
}

// OAuth allows each parameter once (RFC 6749, section 3.1).
function allowedParameters(
  sent: URLSearchParams,
  { parameters }: AuthRequest,
): URLSearchParams | undefined {
  const allowed = new URLSearchParams();
  for (const name of parameters) {
    const [value, duplicate] = sent.getAll(name);
    if (duplicate !== undefined) {
      return undefined;
    }
    if (value !== undefined) {
      allowed.set(name, value);
    }
  }
  return allowed;
}

async function isLimited(
  path: string,
  { limit }: AuthRequest,
  { headers, now }: { readonly headers: Headers; readonly now: Date },
): Promise<boolean> {
  const answer = await withAppErrors("countCliAuthRequest", () =>
    countRequest(
      `cli-auth:${path}:${clientKeyFromHeaders(headers)}`,
      limit,
      now,
    ),
  );
  return answer === "limited";
}

async function answerPost(
  path: string,
  request: Request,
  now: Date,
): Promise<Response> {
  const post = Object.hasOwn(POSTS, path) ? POSTS[path] : undefined;
  if (post === undefined) {
    return new Response(null, { status: HTTP_STATUS.notFound });
  }
  if (await isLimited(path, post, { headers: request.headers, now })) {
    return oauthError(HTTP_STATUS.tooManyRequests, "temporarily_unavailable");
  }
  const body = await readSmallText(request, BODY_MAX_BYTES);
  const form =
    body.kind === "read"
      ? allowedParameters(new URLSearchParams(body.value), post)
      : undefined;
  if (form === undefined) {
    return oauthError(HTTP_STATUS.badRequest, "invalid_request");
  }
  const response = await cliAuth().handler(
    new Request(new URL(path, linkOrigin()), {
      method: "POST",
      headers: { "content-type": FORM_TYPE },
      body: form.toString(),
    }),
  );
  // Leaves out any cookie, because the CLI's requests never use one.
  return new Response(response.body, {
    status: response.status,
    headers: {
      ...NO_STORE,
      "Content-Type":
        response.headers.get("content-type") ?? "application/json",
    },
  });
}

/** Answers the CLI's own requests, and no others that Better Auth offers. */
async function answerCliAuthPost(
  path: readonly string[],
  request: Request,
  now: Date,
): Promise<Response> {
  try {
    return await answerPost(`${CLI_AUTH_PATH}/${path.join("/")}`, request, now);
  } catch (error) {
    if (error instanceof AppError) {
      return oauthError(
        HTTP_STATUS.serviceUnavailable,
        "temporarily_unavailable",
      );
    }
    throw error;
  }
}

function approvalFrom(location: string | null): Approval {
  if (location === null) {
    return { kind: "refused" };
  }
  const page = new URL(CLI_APPROVE_PATH, linkOrigin());
  const url = new URL(location, linkOrigin());
  if (url.origin !== page.origin || url.pathname !== page.pathname) {
    // The only other place is the CLI, which waits on the person's computer.
    return url.hostname === CLI_CALLBACK_HOST
      ? { kind: "elsewhere", url: url.href }
      : { kind: "refused" };
  }
  return url.searchParams.has("sig")
    ? { kind: "ask", signedQuery: url.search.slice(1) }
    : { kind: "refused" };
}

async function checkedApproval(request: Request, now: Date): Promise<Approval> {
  const { headers, url } = request;
  const query = allowedParameters(new URL(url).searchParams, AUTHORIZE);
  if (
    query === undefined ||
    (await isLimited(CLI_AUTHORIZE_PATH, AUTHORIZE, { headers, now }))
  ) {
    return { kind: "refused" };
  }
  // Without this, someone who approved once would never be asked again.
  query.set("prompt", "consent");
  const authorize = new URL(CLI_AUTHORIZE_PATH, linkOrigin());
  authorize.search = query.toString();
  const response = await cliAuth().handler(
    new Request(authorize, {
      headers: { cookie: headers.get("cookie") ?? "" },
    }),
  );
  return approvalFrom(response.headers.get("location"));
}

/**
 * Checks what the CLI asked for when it opened the browser. The answer says
 * what to ask the person, or where to send an error that the CLI should get.
 */
async function startCliApproval(
  request: Request,
  now: Date,
): Promise<Approval> {
  try {
    return await checkedApproval(request, now);
  } catch (error) {
    if (error instanceof AppError) {
      return { kind: "refused" };
    }
    throw error;
  }
}

export { APPROVAL_COOKIE, answerCliAuthPost, startCliApproval };
