const DEFAULT_TIME_ZONE = "UTC";

const ACCOUNT_STATES = ["invited", "signed_up"] as const;

const USER_NAME_MAX = 60;

const EMAIL_MAX = 254;

const TIME_ZONE_MAX = 64;

const SIGN_IN_LINK_MINUTES = 30;

export {
  ACCOUNT_STATES,
  DEFAULT_TIME_ZONE,
  EMAIL_MAX,
  SIGN_IN_LINK_MINUTES,
  TIME_ZONE_MAX,
  USER_NAME_MAX,
};
