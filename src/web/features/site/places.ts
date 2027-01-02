import { FIGHT_PATH, GOALS_PATH, MONITOR_PATH, STORE_PATH } from "@/shared/constants/routes.ts";
import { TIMER_PATH } from "@/shared/constants/timer.ts";

// Home's header and the site panel show the same icons for the pages that they both link to.
const GOALS_PLACE = {
  href: GOALS_PATH,
  icon: "goal",
  label: "goalsPage.name",
} as const;
const MONITOR_PLACE = {
  href: MONITOR_PATH,
  icon: "chart",
  label: "monitor.heading",
} as const;
const TIMER_PLACE = {
  href: TIMER_PATH,
  icon: "hourglass",
  label: "timer.heading",
} as const;
const FIGHT_PLACE = {
  href: FIGHT_PATH,
  icon: "swords",
  label: "fights.heading",
} as const;
const STORE_PLACE = {
  href: STORE_PATH,
  icon: "coins",
  label: "store.heading",
} as const;

export { FIGHT_PLACE, GOALS_PLACE, MONITOR_PLACE, STORE_PLACE, TIMER_PLACE };
