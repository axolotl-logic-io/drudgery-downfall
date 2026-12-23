import type { MoveGrimoire } from "@/domain/features/passages/move-choices.ts";

const NO_MOVE_GRIMOIRES: readonly MoveGrimoire[] = [];

// Long enough for any name a user would call a grimoire, short enough that
// a name can't carry a message of its own in the site's emails.
const GRIMOIRE_NAME_MAX_LENGTH = 80;

const STARTING_CONTEXT_MAX_LENGTH = 2000;

const GRIMOIRE_STATUSES = ["active", "deleted"] as const;

// How long an invitation's emailed acceptance link works.
const INVITATION_LINK_LIFETIME_DAYS = 7;
// How many invitations one person may send in an hour, across every quest.
const INVITATIONS_PER_HOUR = 20;

export {
  GRIMOIRE_NAME_MAX_LENGTH,
  GRIMOIRE_STATUSES,
  INVITATION_LINK_LIFETIME_DAYS,
  INVITATIONS_PER_HOUR,
  NO_MOVE_GRIMOIRES,
  STARTING_CONTEXT_MAX_LENGTH,
};
