/**
 * The monster of a live fight attacks after each break. The monster of a
 * correspondence fight attacks at midnight.
 */
const FIGHT_MODES = ["live", "correspondence"] as const;
type FightMode = (typeof FIGHT_MODES)[number];

/** A monster stops attacking someone who has done nothing for this long. */
const FIGHT_RESTING_DAYS = 3;

export type { FightMode };
export { FIGHT_MODES, FIGHT_RESTING_DAYS };
