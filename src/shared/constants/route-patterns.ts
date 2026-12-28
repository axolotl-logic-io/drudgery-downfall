// A path that matches no pattern is recorded as this, never as itself.
const OTHER_ROUTE = "other";

const ROUTE_PATTERNS = [
  "/",
  "/badlands",
  "/cli/approve",
  "/cli/device",
  "/credits",
  "/grimoires",
  "/grimoires/[grimoireId]",
  "/login",
  "/login/link",
  "/priorities",
  "/settings",
  "/signup",
  "/timer",
  "/timer/setup",
  "/timer/user/[account]",
  "/api/analytics",
  "/api/analytics/export",
  "/api/cli/account",
  "/api/cli/analytics/errors/[groupId]",
  "/api/cli/analytics/export",
  "/api/cli/analytics/health",
  "/api/cli/analytics/usage",
  "/api/cli/auth/[...path]",
  "/api/cli/feedback",
  "/api/cli/feedback/export",
  "/api/errors",
  "/api/schedules/usage-totals",
  "/api/timer",
  "/api/timer/[account]",
  "/api/zotero/callback",
] as const;

export { OTHER_ROUTE, ROUTE_PATTERNS };
