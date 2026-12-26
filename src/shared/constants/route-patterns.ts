// A path that matches no pattern is recorded as this, never as itself.
const OTHER_ROUTE = "other";

const ROUTE_PATTERNS = [
  "/",
  "/badlands",
  "/credits",
  "/grimoires",
  "/grimoires/[grimoireId]",
  "/login",
  "/login/link",
  "/settings",
  "/signup",
  "/timer",
  "/timer/setup",
  "/timer/user/[account]",
  "/api/analytics",
  "/api/analytics/export",
  "/api/errors",
  "/api/schedules/usage-totals",
  "/api/timer",
  "/api/timer/[account]",
  "/api/zotero/callback",
] as const;

export { OTHER_ROUTE, ROUTE_PATTERNS };
