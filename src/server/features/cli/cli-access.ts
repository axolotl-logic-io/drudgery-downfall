import { and, eq, gt, isNull } from "drizzle-orm";
import type { CliAccount, CliProblem } from "@/domain/features/accounts/cli-account.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import { countSender } from "@/server/features/accounts/rate-limits.ts";
import { hashCliToken } from "@/server/features/cli/cli-auth.ts";
import { type CliPermission, canHavePermission } from "@/server/features/cli/cli-permissions.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { oauthAccessTokens, oauthClients } from "@/server/shared/db/tables/oauth.ts";
import { users } from "@/server/shared/db/tables/users.ts";
import { withAppErrors } from "@/server/shared/errors/to-app-error.ts";
import { orOnAppError } from "@/shared/app-error.ts";
import { systemNow } from "@/shared/clock.ts";
import { CLI_CLIENT_ID } from "@/shared/constants/cli.ts";
import { HTTP_STATUS } from "@/shared/constants/http-status.ts";
import { privateJson } from "@/shared/private-json.ts";

interface CliUser extends CliAccount {
  readonly id: UserId;
}

type CliAnswer = (user: CliUser, now: Date) => Promise<Response | CliProblem>;

const BEARER = /^Bearer (?<token>[\w-]{1,200})$/iu;
const REQUEST_LIMIT = { name: "cli", requests: 300, windowMinutes: 15 } as const;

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

// The token stands for the account as it is now, so someone who stops being an
// admin loses that access at once. Cookies never count here.
async function cliUser(headers: Headers, now: Date): Promise<CliUser | undefined> {
  const { token } = BEARER.exec(headers.get("authorization") ?? "")?.groups ?? {};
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
      .innerJoin(oauthClients, eq(oauthClients.clientId, oauthAccessTokens.clientId))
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
  if (!canHavePermission(isAdmin, permission)) {
    return "admins-only";
  }
  return permissions.includes(permission) ? undefined : "permission-missing";
}

async function checkedAnswer(
  headers: Headers,
  permission: CliPermission | undefined,
  answer: CliAnswer,
): Promise<Response | CliProblem> {
  const now = systemNow();
  const user = await cliUser(headers, now);
  if (user === undefined) {
    return "signed-out";
  }
  const count = await withAppErrors("countCliRequest", () =>
    countSender(REQUEST_LIMIT, user.id, now),
  );
  if (count === "limited") {
    return "limited";
  }
  return missingAccess(user, permission) ?? (await answer(user, now));
}

/**
 * Answers a request from the CLI if its account may do this. An answer that is
 * the name of a problem tells the CLI about that problem.
 */
async function answerCli(
  { headers }: Request,
  permission: CliPermission | undefined,
  answer: CliAnswer,
): Promise<Response> {
  const response = await orOnAppError(
    () => checkedAnswer(headers, permission, answer),
    "site-fault",
  );
  return typeof response === "string"
    ? privateJson({ problem: response }, PROBLEM_STATUS[response])
    : response;
}

export type { CliUser };
export { answerCli };
