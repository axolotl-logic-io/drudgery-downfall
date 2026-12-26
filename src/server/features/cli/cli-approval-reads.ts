import { cookies } from "next/headers";
import type { UserId } from "@/domain/shared/ids.ts";
import { readAnalyticsSettings } from "@/server/features/analytics/analytics-settings-reads.ts";
import {
  ADMIN_PERMISSIONS,
  CLI_APPROVAL_COOKIE,
  CLI_PERMISSIONS,
} from "@/shared/constants/cli.ts";

type CliPermission = (typeof CLI_PERMISSIONS)[number];

interface CliApproval {
  readonly signedQuery: string;
  readonly permissions: readonly CliPermission[];
}

const ADMINS_ONLY: ReadonlySet<string> = new Set(ADMIN_PERMISSIONS);

/** The permissions that this account can give the CLI. */
async function readCliPermissions(
  user: UserId,
): Promise<readonly CliPermission[]> {
  const { isAdmin } = await readAnalyticsSettings(user);
  return CLI_PERMISSIONS.filter(
    (permission) => isAdmin || !ADMINS_ONLY.has(permission),
  );
}

/** What the CLI asked for in this browser, if it still waits for an answer. */
async function readCliApproval(user: UserId): Promise<CliApproval | undefined> {
  const signedQuery = (await cookies()).get(CLI_APPROVAL_COOKIE)?.value;
  if (signedQuery === undefined || signedQuery === "") {
    return undefined;
  }
  const scope = new URLSearchParams(signedQuery).get("scope") ?? "";
  const asked: ReadonlySet<string> = new Set(scope.split(" "));
  const permissions = await readCliPermissions(user);
  return {
    signedQuery,
    permissions: permissions.filter((permission) => asked.has(permission)),
  };
}

export type { CliPermission };
export { readCliApproval, readCliPermissions };
