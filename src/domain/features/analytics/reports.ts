// What the reports hold. The site sends them, and the CLI checks them.
import { z } from "zod";
import { SPEED_METRICS } from "@/shared/constants/analytics.ts";

// Empty when the report isn't split by day, week, or month.
const PERIOD_START = z.string().nullable();

const ACTIVE_ACCOUNTS = z.object({
  startsOn: PERIOD_START,
  accounts: z.number(),
});

const ACTION_USE = z.object({
  startsOn: PERIOD_START,
  action: z.string(),
  saved: z.number(),
  refused: z.number(),
  failed: z.number(),
  abandoned: z.number(),
  accounts: z.number(),
});

const PAGE_USE = z.object({
  startsOn: PERIOD_START,
  route: z.string(),
  views: z.number(),
  accounts: z.number(),
});

const MONSTER_FIGHTS = z.object({
  startsOn: PERIOD_START,
  monster: z.string(),
  fights: z.number(),
  slain: z.number(),
  defeated: z.number(),
  fled: z.number(),
  accounts: z.number(),
});

const USE_REPORT = z.object({
  since: z.string(),
  activeAccounts: ACTIVE_ACCOUNTS.array().readonly(),
  actions: ACTION_USE.array().readonly(),
  pages: PAGE_USE.array().readonly(),
  fights: MONSTER_FIGHTS.array().readonly(),
});

const ERROR_COUNT = z.object({
  id: z.string(),
  name: z.string(),
  operation: z.string().nullable(),
  source: z.string(),
  message: z.string(),
  count: z.number(),
  accounts: z.number(),
  firstSeen: z.string(),
  isNew: z.boolean(),
});

// Different errors, from signed-in accounts and signed-out visitors together.
const ERROR_TOTALS = z.object({ all: z.number(), new: z.number() });

const FAILED_ACTION = z.object({
  action: z.string(),
  reason: z.string().nullable(),
  count: z.number(),
  accounts: z.number(),
});

const SLOW_PAGE = z.object({
  route: z.string(),
  metric: z.enum(SPEED_METRICS),
  value: z.number(),
  limit: z.number(),
  loads: z.number(),
});

const HEALTH_REPORT = z.object({
  since: z.string(),
  errorTotals: ERROR_TOTALS,
  signedInErrors: ERROR_COUNT.array().readonly(),
  signedOutErrors: ERROR_COUNT.array().readonly(),
  failedActions: FAILED_ACTION.array().readonly(),
  slowPages: SLOW_PAGE.array().readonly(),
});

const ERROR_OCCURRENCE = z.object({
  at: z.string(),
  // Empty when nobody was signed in.
  userId: z.string().nullable(),
  isTestAccount: z.boolean(),
  route: z.string().nullable(),
  release: z.string().nullable(),
  browser: z.string().nullable(),
  device: z.string().nullable(),
  digest: z.string().nullable(),
  count: z.number(),
  stack: z.string().nullable(),
  details: z.unknown(),
  breadcrumbs: z.unknown(),
});

const ERROR_REPORT = z.object({
  id: z.string(),
  name: z.string(),
  operation: z.string().nullable(),
  source: z.string(),
  message: z.string(),
  firstSeenAt: z.string(),
  lastSeenAt: z.string(),
  count: z.number(),
  accounts: z.number(),
  latest: ERROR_OCCURRENCE.array().readonly(),
});

type ActiveAccounts = z.infer<typeof ACTIVE_ACCOUNTS>;
type ActionUse = z.infer<typeof ACTION_USE>;
type PageUse = z.infer<typeof PAGE_USE>;
type MonsterFights = z.infer<typeof MONSTER_FIGHTS>;
type UseReport = Readonly<z.infer<typeof USE_REPORT>>;
type ErrorCount = z.infer<typeof ERROR_COUNT>;
type ErrorTotals = z.infer<typeof ERROR_TOTALS>;
type FailedAction = z.infer<typeof FAILED_ACTION>;
type SlowPage = z.infer<typeof SLOW_PAGE>;
type HealthReport = Readonly<z.infer<typeof HEALTH_REPORT>>;
type ErrorOccurrence = z.infer<typeof ERROR_OCCURRENCE>;
type ErrorReport = Readonly<z.infer<typeof ERROR_REPORT>>;

export type {
  ActionUse,
  ActiveAccounts,
  ErrorCount,
  ErrorOccurrence,
  ErrorReport,
  ErrorTotals,
  FailedAction,
  HealthReport,
  MonsterFights,
  PageUse,
  SlowPage,
  UseReport,
};
export { ERROR_REPORT, HEALTH_REPORT, USE_REPORT };
