import {
  ADMIN_PERMISSIONS,
  type CLI_PERMISSIONS,
} from "@/shared/constants/cli.ts";

type CliPermission = (typeof CLI_PERMISSIONS)[number];

const ADMINS_ONLY: ReadonlySet<string> = new Set(ADMIN_PERMISSIONS);

/** Whether the account's role lets the CLI have this permission. */
function canHavePermission(isAdmin: boolean, permission: string): boolean {
  return isAdmin || !ADMINS_ONLY.has(permission);
}

export type { CliPermission };
export { canHavePermission };
