const DEFAULT_TIME_ZONE = "UTC";

const USER_ROLES = ["user", "admin"] as const;

// Whether the account's user has completed sign-up.
const ACCOUNT_STATES = ["invited", "signed_up"] as const;

// Sixty characters hold any name the user is likely to give, and the column's
// check refuses longer ones.
const USER_NAME_MAX = 60;

// The longest address that mail can be delivered to (RFC 5321).
const EMAIL_MAX = 254;

// Longer than any IANA time zone name.
const TIME_ZONE_MAX = 64;

// How long the emailed sign-in link works.
const SIGN_IN_LINK_MINUTES = 30;

export {
  ACCOUNT_STATES,
  DEFAULT_TIME_ZONE,
  EMAIL_MAX,
  SIGN_IN_LINK_MINUTES,
  TIME_ZONE_MAX,
  USER_NAME_MAX,
  USER_ROLES,
};
