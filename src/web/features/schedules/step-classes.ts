/** What surrounds a minus button, a number and a plus button. */
const STEP_GROUP = "flex rounded-control border border-line bg-field";

const STEP_BUTTON =
  "grid size-target cursor-pointer place-items-center rounded-control text-primary hover:bg-row-highlight disabled:cursor-not-allowed disabled:opacity-50 aria-disabled:hover:bg-transparent";

const STEP_COUNT = "w-10 min-w-0 bg-transparent text-center font-semibold tabular-nums";

export { STEP_BUTTON, STEP_COUNT, STEP_GROUP };
