import type { MoveGrimoire } from "@/domain/features/passages/move-choices.ts";

const NO_MOVE_GRIMOIRES: readonly MoveGrimoire[] = [];

// Long enough for any name a user would call a grimoire, short enough that
// a name can't carry a message of its own in the site's emails.
const GRIMOIRE_NAME_MAX = 80;

const STARTING_CONTEXT_MAX = 2000;

const GRIMOIRE_STATUSES = ["active", "deleted"] as const;

// How many of a grimoire's passages its card on the Grimoires page may show.
const PINNED_PASSAGES_MAX = 200;

// How many days a grimoire goes without activity before it rests.
const RESTING_DAYS = 30;

// How long an invitation's emailed acceptance link works.
const INVITATION_LINK_LIFETIME_DAYS = 7;
// How many invitations one person may send in an hour, across every grimoire.
const INVITATIONS_PER_HOUR = 20;

export {
  GRIMOIRE_NAME_MAX,
  GRIMOIRE_STATUSES,
  INVITATION_LINK_LIFETIME_DAYS,
  INVITATIONS_PER_HOUR,
  NO_MOVE_GRIMOIRES,
  PINNED_PASSAGES_MAX,
  RESTING_DAYS,
  STARTING_CONTEXT_MAX,
};
