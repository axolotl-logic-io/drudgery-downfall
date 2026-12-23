const DEFAULT_TIME_ZONE = "UTC";

const USER_ROLES = ["user", "admin"] as const;

// Whether the account's user has completed sign-up.
const ACCOUNT_STATES = ["invited", "signed_up"] as const;

// Sixty characters hold any name the user is likely to give, and the column's
// check refuses longer ones.
const USER_NAME_MAX_LENGTH = 60;

export { ACCOUNT_STATES, DEFAULT_TIME_ZONE, USER_NAME_MAX_LENGTH, USER_ROLES };
