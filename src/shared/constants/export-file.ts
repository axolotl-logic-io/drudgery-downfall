import {
  ANALYTICS_EXPORT_PATH,
  BREADCRUMBS_MAX,
  DAYS_KEPT,
} from "@/shared/constants/analytics.ts";

const EXPORT_USERS_PARAMETER = "users";
const EXPORT_USERS_ALL = "all";
const EXPORT_ALL_PATH = `${ANALYTICS_EXPORT_PATH}?${EXPORT_USERS_PARAMETER}=${EXPORT_USERS_ALL}`;

// The browser saves a file only if it ends with this, because a download that
// stops early can look finished.
const EXPORT_ENDING = '"complete": true\n}\n';

const FIELD_MEANINGS: Readonly<Record<string, string>> = {
  id: "The ID of the record.",
  at: "When it happened. For a record that counts repeats, the first time.",
  lastAt: "The last time, for a record that counts repeats.",
  grimoireId: "The ID of the grimoire, if there was one and it still exists.",
  passageId: "The ID of the passage, if there was one and it still exists.",
  source:
    "Whether the site’s server or your browser recorded it: server or browser.",
  action: "What you did, such as task.check-off.",
  outcome: "How it ended: saved, refused, failed, or abandoned.",
  reason: "A short code for why it didn’t work.",
  count: "How many times it happened.",
  combineKey: "A code that joins repeats of the same action into one record.",
  durationMs:
    "How long the server took, in milliseconds. For repeats, the slowest time.",
  release: "The version of the site that was running.",
  fightId: "The ID of your fight at that moment, or of your latest one.",
  monster: "The monster in that fight.",
  monsterHealth: "The monster’s health.",
  playerHealth: "Your health, from 0 to 100.",
  fightState:
    "fighting, or how your latest fight ended: slaying, defeated, or fled.",
  fightEndedAt: "When your latest fight ended.",
  pageLoadId:
    "Records with the same ID come from one full load of the site in a tab.",
  route: "The kind of page, without its exact address.",
  device: "The kind of device: phone, tablet, or desktop.",
  metric:
    "What was measured. LCP: the time until the main content appears. INP: the time the page takes to respond. CLS: how much the page moves while it loads. FCP: the time until the first content appears. TTFB: the time until the server starts to answer.",
  value: "The measurement, in milliseconds. CLS is a score without a unit.",
  groupId: "Errors with the same ID are the same problem.",
  name: "The kind of error.",
  operation: "What the site was doing when the error happened.",
  message: "The error’s message, without quoted text, addresses, or IDs.",
  digest: "A short code that the site’s framework gave the error.",
  browser: "The browser and its version.",
  stack: "Where in the site’s code the error happened.",
  details:
    "For a database error, the query without its values, and what refused it.",
  breadcrumbs: `Up to ${BREADCRUMBS_MAX} steps that came before the error.`,
};

const EVERYONE_FIELD_MEANINGS: Readonly<Record<string, string>> = {
  ...FIELD_MEANINGS,
  userId:
    "The ID of the account. It is empty for an error when nobody was signed in.",
  isTestAccount: "Whether the account is a test account.",
  groupFirstSeenAt: "When the problem first happened to anyone.",
  groupLastSeenAt: "When the problem last happened to anyone.",
  period: "The length of time that a total covers: day, week, or month.",
  startsOn: "The first date that a total covers.",
  kind: "What a total counts: action, page, error, active-accounts, or signed-out.",
  name: "In errors, the kind of error. In totals, the action or page counted.",
  accounts: "How many accounts a total counts.",
};

const TIMES_NOTE = "Every time is in UTC. A field without a value is null.";
const COMPLETE_NOTE = "The last line says that the file is whole.";

const FILE_NOTES = {
  times: TIMES_NOTE,
  actions: "One record for each thing done, such as checking off a task.",
  pageViews: "One record for each page shown.",
  pageSpeeds: "One record for each measurement of a page’s speed.",
  errors: "One record for each error. A repeated error can share a record.",
  complete: COMPLETE_NOTE,
} as const;

const OWN_EXPORT_NOTES = {
  about: `The actions, page views, page speeds, and errors we have stored for your account. We delete each record after ${DAYS_KEPT} days.`,
  ...FILE_NOTES,
  leftOut:
    "We left out the code that groups the same error from many people. We also left out when an error first and last happened to anyone, because that can be about other people.",
  fields: FIELD_MEANINGS,
} as const;

const EVERYONE_EXPORT_NOTES = {
  about: `Everyone’s analytics records, and the errors from signed-out visitors. We delete each record after ${DAYS_KEPT} days.`,
  ...FILE_NOTES,
  totals: "Daily, weekly, and monthly totals, without test accounts.",
  leftOut: "We left out the code that groups the same error from many people.",
  fields: EVERYONE_FIELD_MEANINGS,
} as const;

export {
  COMPLETE_NOTE,
  EVERYONE_EXPORT_NOTES,
  EXPORT_ALL_PATH,
  EXPORT_ENDING,
  EXPORT_USERS_ALL,
  EXPORT_USERS_PARAMETER,
  OWN_EXPORT_NOTES,
  TIMES_NOTE,
};
