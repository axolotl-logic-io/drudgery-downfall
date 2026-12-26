import { isAPIError } from "better-auth/api";
import { and, eq } from "drizzle-orm";
import type { UserId } from "@/domain/shared/ids.ts";
import { HTTP_STATUS } from "@/server/constants/http-status.ts";
import { countRequest } from "@/server/features/accounts/rate-limits.ts";
import { requestHeaders } from "@/server/features/accounts/sessions.ts";
import { readAnalyticsSettingsNow } from "@/server/features/analytics/analytics-settings-reads.ts";
import { cliAuth } from "@/server/features/cli/cli-auth.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { deviceCodes } from "@/server/shared/db/tables/oauth.ts";
import { withAppErrors } from "@/server/shared/errors/to-app-error.ts";
import {
  ADMIN_PERMISSIONS,
  CLI_CALLBACK_HOST,
} from "@/shared/constants/cli.ts";

const DEVICE_LIMIT = { requests: 10, windowMinutes: 15 } as const;

const ADMINS_ONLY: ReadonlySet<string> = new Set(ADMIN_PERMISSIONS);

// People copy a code with spaces or a hyphen in it.
const BETWEEN_CHARACTERS = /[^a-z\d]/giu;

type DeviceApproval = "approved" | "limited" | "unknown-code";

// Better Auth answers a code or a query that it can't use with an error.
async function unlessRefused<T>(
  call: () => Promise<T>,
): Promise<T | undefined> {
  try {
    return await call();
  } catch (error) {
    if (
      isAPIError(error) &&
      error.statusCode < HTTP_STATUS.internalServerError
    ) {
      return undefined;
    }
    throw error;
  }
}

async function permittedScope(user: UserId, asked: string): Promise<string> {
  const { isAdmin } = await readAnalyticsSettingsNow(user);
  return asked
    .split(" ")
    .filter((scope) => scope !== "" && (isAdmin || !ADMINS_ONLY.has(scope)))
    .join(" ");
}

/**
 * Saves the answer from the page that asks about the CLI. Returns the address
 * on the person's own computer where the CLI waits, or nothing if the request
 * is too old or was changed.
 */
async function answerCliApproval(
  user: UserId,
  signedQuery: string,
  isApproved: boolean,
): Promise<string | undefined> {
  return await withAppErrors(
    "answerCliApproval",
    async () => {
      const asked = new URLSearchParams(signedQuery).get("scope") ?? "";
      const scope = await permittedScope(user, asked);
      const answer = await unlessRefused(async () =>
        cliAuth().api.oauth2Consent({
          body: { accept: isApproved, scope, oauth_query: signedQuery },
          headers: await requestHeaders(),
        }),
      );
      const url = answer === undefined ? null : URL.parse(answer.url);
      return url?.hostname === CLI_CALLBACK_HOST ? url.href : undefined;
    },
    user,
  );
}

/** Approves the code that a CLI without a browser shows. */
async function approveCliDevice(
  user: UserId,
  typed: string,
  now: Date,
): Promise<DeviceApproval> {
  const code = typed.replaceAll(BETWEEN_CHARACTERS, "").toUpperCase();
  return await withAppErrors(
    "approveCliDevice",
    async () => {
      const key = `cli-device:account:${user}`;
      if ((await countRequest(key, DEVICE_LIMIT, now)) === "limited") {
        return "limited";
      }
      const headers = await requestHeaders();
      const { api } = cliAuth();
      const claimed = await unlessRefused(() =>
        api.deviceVerify({ query: { user_code: code }, headers }),
      );
      // Only the account that claimed the code sees its scope.
      if (claimed?.status !== "pending" || claimed.scope === undefined) {
        return "unknown-code";
      }
      await getDb()
        .update(deviceCodes)
        .set({ scope: await permittedScope(user, claimed.scope ?? "") })
        .where(
          and(
            eq(deviceCodes.userCode, code),
            eq(deviceCodes.userId, user),
            eq(deviceCodes.status, "pending"),
          ),
        );
      const approved = await unlessRefused(() =>
        api.deviceApprove({ body: { userCode: code }, headers }),
      );
      return approved === undefined ? "unknown-code" : "approved";
    },
    user,
  );
}

export type { DeviceApproval };
export { answerCliApproval, approveCliDevice, DEVICE_LIMIT };
