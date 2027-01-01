// The first migration saves this client, with the address below. Later
// migrations add the permissions of new features to it.
const CLI_CLIENT_ID = "drudgery-cli";
// The CLI adds its own port. Everything else must match exactly.
const CLI_CALLBACK_PATH = "/callback";
const CLI_CALLBACK_HOST = "127.0.0.1";

const CLI_AUTH_PATH = "/api/cli/auth";
const CLI_AUTHORIZE_PATH = `${CLI_AUTH_PATH}/oauth2/authorize`;
const CLI_TOKEN_PATH = `${CLI_AUTH_PATH}/oauth2/token`;
const CLI_REVOKE_PATH = `${CLI_AUTH_PATH}/oauth2/revoke`;
const CLI_DEVICE_CODE_PATH = `${CLI_AUTH_PATH}/device/code`;

const CLI_APPROVE_PATH = "/cli/approve";
const CLI_DEVICE_PATH = "/cli/device";

const CLI_APPROVAL_MINUTES = 10;
const CLI_DAYS = 30;

const CLI_REQUEST_FIELD = "request";
const CLI_ANSWER_FIELD = "answer";
const CLI_ANSWERS = { approve: "approve", decline: "decline" } as const;
const CLI_CODE_FIELD = "code";

// Keeps what the CLI asked for while the person signs in and answers.
const CLI_APPROVAL_COOKIE = "drudgery-cli-request";

const CLI_ACCOUNT_PATH = "/api/cli/account";
const CLI_EXPORT_PATH = "/api/cli/analytics/export";
const CLI_HEALTH_PATH = "/api/cli/analytics/health";
const CLI_USAGE_PATH = "/api/cli/analytics/usage";
const CLI_ERRORS_PATH = "/api/cli/analytics/errors";
const CLI_FEEDBACK_PATH = "/api/cli/feedback";
const CLI_FEEDBACK_EXPORT_PATH = "/api/cli/feedback/export";

const REPORT_SINCE_PARAMETER = "since";
const REPORT_PERIOD_PARAMETER = "period";
const REPORT_TESTS_PARAMETER = "tests";
const REPORT_NO_ADMINS_PARAMETER = "no-admins";

const READ_OWN_ANALYTICS = "analytics:read";
const READ_ALL_ANALYTICS = "analytics:read-all";
const READ_OWN_FEEDBACK = "feedback:read";
const READ_ALL_FEEDBACK = "feedback:read-all";

// A new feature adds its permissions here and to the saved client.
const CLI_PERMISSIONS = [
  READ_OWN_ANALYTICS,
  READ_ALL_ANALYTICS,
  READ_OWN_FEEDBACK,
  READ_ALL_FEEDBACK,
] as const;
const ADMIN_PERMISSIONS = [READ_ALL_ANALYTICS, READ_ALL_FEEDBACK] as const;
// Without this one, a sign-in would end with the browser's session.
const STAY_SIGNED_IN = "offline_access";
const CLI_SCOPES = [STAY_SIGNED_IN, ...CLI_PERMISSIONS] as const;

const CLI_PROBLEMS = [
  "admins-only",
  "busy",
  "invalid-options",
  "limited",
  "not-found",
  "permission-missing",
  "signed-out",
  "site-fault",
] as const;

export {
  ADMIN_PERMISSIONS,
  CLI_ACCOUNT_PATH,
  CLI_ANSWER_FIELD,
  CLI_ANSWERS,
  CLI_APPROVAL_COOKIE,
  CLI_APPROVAL_MINUTES,
  CLI_APPROVE_PATH,
  CLI_AUTH_PATH,
  CLI_AUTHORIZE_PATH,
  CLI_CALLBACK_HOST,
  CLI_CALLBACK_PATH,
  CLI_CLIENT_ID,
  CLI_CODE_FIELD,
  CLI_DAYS,
  CLI_DEVICE_CODE_PATH,
  CLI_DEVICE_PATH,
  CLI_ERRORS_PATH,
  CLI_EXPORT_PATH,
  CLI_FEEDBACK_EXPORT_PATH,
  CLI_FEEDBACK_PATH,
  CLI_HEALTH_PATH,
  CLI_PERMISSIONS,
  CLI_PROBLEMS,
  CLI_REQUEST_FIELD,
  CLI_REVOKE_PATH,
  CLI_SCOPES,
  CLI_TOKEN_PATH,
  CLI_USAGE_PATH,
  READ_ALL_ANALYTICS,
  READ_ALL_FEEDBACK,
  READ_OWN_ANALYTICS,
  READ_OWN_FEEDBACK,
  REPORT_NO_ADMINS_PARAMETER,
  REPORT_PERIOD_PARAMETER,
  REPORT_SINCE_PARAMETER,
  REPORT_TESTS_PARAMETER,
};
