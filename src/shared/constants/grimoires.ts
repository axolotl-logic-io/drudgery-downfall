import type { MoveGrimoire } from "@/domain/features/passages/move-choices.ts";

const NO_MOVE_GRIMOIRES: readonly MoveGrimoire[] = [];

const GRIMOIRE_NAME_MAX = 80;

const MOTIVATION_MAX = 2000;

const GRIMOIRE_STATUSES = ["active", "deleted"] as const;

const PINNED_PASSAGES_MAX = 200;

const RESTING_DAYS = 30;

const INVITATION_LINK_LIFETIME_DAYS = 7;
const INVITATIONS_PER_HOUR = 20;

export {
  GRIMOIRE_NAME_MAX,
  GRIMOIRE_STATUSES,
  INVITATION_LINK_LIFETIME_DAYS,
  INVITATIONS_PER_HOUR,
  MOTIVATION_MAX,
  NO_MOVE_GRIMOIRES,
  PINNED_PASSAGES_MAX,
  RESTING_DAYS,
};
