const ANALYTICS_PATH = "/api/analytics";
const ANALYTICS_EXPORT_PATH = "/api/analytics/export";
const ERRORS_PATH = "/api/errors";

const DAYS_KEPT = 90;

const DEVICE_KINDS = ["phone", "tablet", "desktop"] as const;

const SPEED_METRICS = ["LCP", "INP", "CLS", "FCP", "TTFB"] as const;

const TOTAL_PERIODS = ["day", "week", "month"] as const;

const TOTAL_KINDS = [
  "action",
  "page",
  "error",
  "active-accounts",
  "signed-out",
] as const;

// usage_totals has no empty columns, so a kind without a name or an outcome
// uses this.
const NO_TOTAL_NAME = "all";

const BREADCRUMB_KINDS = ["page", "request", "click"] as const;
const BREADCRUMBS_MAX = 20;
const ERROR_MESSAGE_MAX = 500;
const ERROR_NAME_MAX = 100;
const ERROR_STACK_MAX = 8000;
const ERRORS_PER_REQUEST = 10;

export {
  ANALYTICS_EXPORT_PATH,
  ANALYTICS_PATH,
  BREADCRUMB_KINDS,
  BREADCRUMBS_MAX,
  DAYS_KEPT,
  DEVICE_KINDS,
  ERROR_MESSAGE_MAX,
  ERROR_NAME_MAX,
  ERROR_STACK_MAX,
  ERRORS_PATH,
  ERRORS_PER_REQUEST,
  NO_TOTAL_NAME,
  SPEED_METRICS,
  TOTAL_KINDS,
  TOTAL_PERIODS,
};
