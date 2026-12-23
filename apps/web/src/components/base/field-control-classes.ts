const FIELD_CONTROL =
  "min-h-target w-full rounded-control border border-(color:--field-control-border) bg-(--field-control-surface) px-3 py-2 text-foreground text-(length:--field-control-size) shadow-(--field-control-shadow) placeholder:text-muted aria-[invalid=true]:border-danger disabled:cursor-not-allowed disabled:opacity-50";

// A select menu's own classes, where a SelectArrow stands in for the browser's
// arrow.
const ARROW_CONTROL = "peer appearance-none pe-9";

export { ARROW_CONTROL, FIELD_CONTROL };
