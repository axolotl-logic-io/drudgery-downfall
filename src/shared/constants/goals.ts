const GOAL_NAME_MAX = 80;

const MOTIVATION_MAX = 2000;

const ACTIVE_GOALS_MAX = 5;

// What a goal is for everyone who shares it.
const STORED_GOAL_STATUSES = ["active", "completed", "deleted"] as const;

// What a goal is for one person, who can postpone it without changing it for
// the others.
const GOAL_STATUSES = ["active", "postponed", "completed", "deleted"] as const;

const PINNED_PASSAGES_MAX = 200;

const RESTING_DAYS = 30;

const INVITATION_LINK_LIFETIME_DAYS = 7;
const INVITATIONS_PER_HOUR = 20;

export {
  ACTIVE_GOALS_MAX,
  GOAL_NAME_MAX,
  GOAL_STATUSES,
  INVITATION_LINK_LIFETIME_DAYS,
  INVITATIONS_PER_HOUR,
  MOTIVATION_MAX,
  PINNED_PASSAGES_MAX,
  RESTING_DAYS,
  STORED_GOAL_STATUSES,
};
