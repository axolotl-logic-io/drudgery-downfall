import { and, eq, gt, isNull } from "drizzle-orm";
import type {
  CliAccount,
  CliProblem,
} from "@/domain/features/accounts/cli-account.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import { HTTP_STATUS } from "@/server/constants/http-status.ts";
import { countRequest } from "@/server/features/accounts/rate-limits.ts";
import { hashCliToken } from "@/server/features/cli/cli-auth.ts";
import { getDb } from "@/server/shared/db/client.ts";
import {
  oauthAccessTokens,
  oauthClients,
} from "@/server/shared/db/tables/oauth.ts";
import { users } from "@/server/shared/db/tables/users.ts";
import { withAppErrors } from "@/server/shared/errors/to-app-error.ts";
import { AppError } from "@/shared/app-error.ts";
import { systemNow } from "@/shared/clock.ts";
import {
  ADMIN_PERMISSIONS,
  CLI_CLIENT_ID,
  type CLI_PERMISSIONS,
} from "@/shared/constants/cli.ts";

type CliPermission = (typeof CLI_PERMISSIONS)[number];

interface CliUser extends CliAccount {
  readonly id: UserId;
}

const BEARER = /^Bearer (?<token>[\w-]{1,200})$/iu;
const REQUEST_LIMIT = { requests: 300, windowMinutes: 15 } as const;

const PROBLEM_STATUS: Readonly<Record<CliProblem, number>> = {
  "admins-only": HTTP_STATUS.forbidden,
  busy: HTTP_STATUS.serviceUnavailable,
  "invalid-options": HTTP_STATUS.badRequest,
  limited: HTTP_STATUS.tooManyRequests,
  "not-found": HTTP_STATUS.notFound,
  "permission-missing": HTTP_STATUS.forbidden,
  "signed-out": HTTP_STATUS.unauthorized,
  "site-fault": HTTP_STATUS.internalServerError,
};

const ADMINS_ONLY: ReadonlySet<string> = new Set(ADMIN_PERMISSIONS);

const NO_STORE = { "Cache-Control": "private, no-store" } as const;

function cliAnswer(value: object): Response {
  return Response.json(value, { headers: NO_STORE });
}

function cliProblem(problem: CliProblem): Response {
  return Response.json(
    { problem },
    { status: PROBLEM_STATUS[problem], headers: NO_STORE },
  );
}

// The token stands for the account as it is now, so someone who stops being an
// admin loses that access at once. Cookies never count here.
async function cliUser(
  headers: Headers,
  now: Date,
): Promise<CliUser | undefined> {
  const { token } =
    BEARER.exec(headers.get("authorization") ?? "")?.groups ?? {};
  if (token === undefined) {
    return undefined;
  }
  const hash = await hashCliToken(token);
  const [user] = await withAppErrors("cliUser", () =>
    getDb()
      .select({
        id: users.id,
        name: users.name,
        email: users.email,
        isAdmin: users.isAdmin,
        permissions: oauthAccessTokens.scopes,
      })
      .from(oauthAccessTokens)
      .innerJoin(users, eq(users.id, oauthAccessTokens.userId))
      .innerJoin(
        oauthClients,
        eq(oauthClients.clientId, oauthAccessTokens.clientId),
      )
      .where(
        and(
          eq(oauthAccessTokens.token, hash),
          eq(oauthClients.clientId, CLI_CLIENT_ID),
          eq(oauthClients.disabled, false),
          isNull(oauthAccessTokens.revoked),
          gt(oauthAccessTokens.expiresAt, now),
        ),
      ),
  );
  return user;
}

function missingAccess(
  { isAdmin, permissions }: CliUser,
  permission: CliPermission | undefined,
): CliProblem | undefined {
  if (permission === undefined) {
    return undefined;
  }
  if (ADMINS_ONLY.has(permission) && !isAdmin) {
    return "admins-only";
  }
  return permissions.includes(permission) ? undefined : "permission-missing";
}

async function checkedAnswer(
  headers: Headers,
  permission: CliPermission | undefined,
  answer: (user: CliUser, now: Date) => Promise<Response>,
): Promise<Response> {
  const now = systemNow();
  const user = await cliUser(headers, now);
  if (user === undefined) {
    return cliProblem("signed-out");
  }
  const count = await withAppErrors("countCliRequest", () =>
    countRequest(`cli:account:${user.id}`, REQUEST_LIMIT, now),
  );
  if (count === "limited") {
    return cliProblem("limited");
  }
  const problem = missingAccess(user, permission);
  return problem === undefined ? await answer(user, now) : cliProblem(problem);
}

/** Answers a request from the CLI if its account may do this. */
async function answerCli(
  { headers }: Request,
  permission: CliPermission | undefined,
  answer: (user: CliUser, now: Date) => Promise<Response>,
): Promise<Response> {
  try {
    return await checkedAnswer(headers, permission, answer);
  } catch (error) {
    if (error instanceof AppError) {
      return cliProblem("site-fault");
    }
    throw error;
  }
}

export type { CliPermission, CliUser };
export { answerCli, cliAnswer, cliProblem };
