const MONSTER_NAME_CLASSES =
  "wrap-anywhere font-heading font-semibold text-lg text-primary";

// The fight card's parts, which the Badlands' monster cards share.
const FIGHT_HEADING_CLASSES =
  "wrap-anywhere font-heading font-semibold text-2xl text-primary";

const FIGHT_LABEL_CLASSES =
  "mb-0.5 font-body text-muted text-xs uppercase tracking-wider";

const FIGHT_STAT_SHEET_CLASSES =
  "[&_dd]:wrap-anywhere grid min-w-0 grid-cols-fight-stats gap-x-2 text-sm [&>div]:col-span-full [&>div]:grid [&>div]:grid-cols-subgrid [&>div]:py-0.5 [&_dd]:min-w-0 [&_dt]:whitespace-nowrap [&_dt]:font-semibold [&_dt]:text-muted";

// A portrait that keeps its width and takes its card's height.
const FIGHT_PORTRAIT_STRETCH_CLASSES =
  "w-fight-illustration min-h-fight-illustration self-stretch";

export {
  FIGHT_HEADING_CLASSES,
  FIGHT_LABEL_CLASSES,
  FIGHT_PORTRAIT_STRETCH_CLASSES,
  FIGHT_STAT_SHEET_CLASSES,
  MONSTER_NAME_CLASSES,
};
