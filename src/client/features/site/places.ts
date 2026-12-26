import { BADLANDS_PATH, GRIMOIRES_PATH } from "@/shared/constants/routes.ts";
import { TIMER_PATH } from "@/shared/constants/timer.ts";

// Home's header and the site panel show the same icons for these pages.
const GRIMOIRES_PLACE = {
  href: GRIMOIRES_PATH,
  icon: "book-open",
  label: "grimoiresPage.name",
} as const;
const TIMER_PLACE = {
  href: TIMER_PATH,
  icon: "hourglass",
  label: "timer.heading",
} as const;
const BADLANDS_PLACE = {
  href: BADLANDS_PATH,
  icon: "swords",
  label: "fights.badlands",
} as const;

export { BADLANDS_PLACE, GRIMOIRES_PLACE, TIMER_PLACE };
