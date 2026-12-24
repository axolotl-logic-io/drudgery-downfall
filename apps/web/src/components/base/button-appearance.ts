import { mergeClasses } from "@/components/base/merge-classes.ts";

type TextVariant =
  | "primary"
  | "secondary"
  | "link"
  | "back"
  | "chip"
  | "row"
  | "item"
  | "excerpt"
  | "cell"
  | "panel-tab";

type ButtonVariant = TextVariant | "icon";
// The variants that have a look for a control that removes something.
type DangerVariant = "primary" | "secondary" | "icon" | "link" | "row";

interface ButtonLook {
  readonly variant?: ButtonVariant;
  readonly size?: "sm" | "md" | undefined;
  readonly tone?: "danger" | undefined;
  readonly label?: string | undefined;
  readonly busy?: boolean | undefined;
  readonly pressed?: boolean | undefined;
  readonly attached?: boolean | undefined;
  readonly docked?: boolean | undefined;
  readonly className?: string | undefined;
}

interface ButtonAppearance {
  readonly className: string;
  readonly "data-button": ButtonVariant;
  readonly "data-button-size": "sm" | "md" | undefined;
  readonly "aria-label": string | undefined;
  readonly "aria-busy": boolean | undefined;
  readonly "aria-pressed": boolean | undefined;
}

const BUTTON_BASE =
  "wrap-anywhere relative inline-flex min-h-target min-w-target max-w-full cursor-pointer items-center justify-center gap-2 rounded-action border-(length:--action-line-width) border-transparent px-4 text-center font-action font-semibold text-base leading-[1.2] no-underline focus-visible:[outline:var(--focus-outline)] focus-visible:outline-offset-(--focus-offset)";

const DISABLED =
  "[&:is(:disabled,[aria-disabled=true],[data-disabled]):not([aria-busy=true])]:cursor-not-allowed [&:is(:disabled,[aria-disabled=true],[data-disabled]):not([aria-busy=true])]:opacity-50 [&:is(:disabled,[aria-disabled=true],[data-disabled]):not([aria-busy=true])]:shadow-none";

const MOTION =
  "button-motion not-disabled:not-aria-disabled:not-aria-busy:motion-safe:hover:-translate-y-px not-disabled:not-aria-disabled:not-aria-busy:motion-safe:active:translate-y-px not-disabled:not-aria-disabled:not-aria-busy:active:shadow-(--action-pressed-shadow)";

const SELECTED =
  "[&:is([aria-pressed=true],[data-selected=true])]:border-primary [&:is([aria-pressed=true],[data-selected=true])]:bg-[color-mix(in_oklab,var(--primary)_18%,var(--action-paper))] [&:is([aria-pressed=true],[data-selected=true])]:text-foreground [&:is([aria-pressed=true],[data-selected=true])]:shadow-[inset_0_2px_3px_var(--action-edge)]";
const PAPER = "border-line bg-action-paper text-action-ink";
const PAPER_SHADOW =
  "not-disabled:not-aria-busy:hover:shadow-[var(--action-paper-edge),var(--action-hover-shadow)]";
const LEFT_ALIGNED = "w-full justify-start py-1.5 text-start";
const ROW_HIGHLIGHT =
  "not-disabled:not-data-disabled:hover:bg-row-highlight not-disabled:not-data-disabled:data-highlighted:bg-row-highlight not-disabled:not-data-disabled:data-[state=checked]:bg-row-highlight not-disabled:not-data-disabled:aria-checked:bg-row-highlight";
const ITEM = `${LEFT_ALIGNED} px-2 font-body font-normal text-foreground text-sm/[1.35] not-disabled:hover:bg-primary/10 data-[completed=true]:text-muted data-[completed=true]:line-through`;

const VARIANTS: Record<ButtonVariant, string> = {
  primary: `${MOTION} action-fill border-[color-mix(in_oklab,var(--button-fill,var(--action-fill))_72%,var(--shadow))] not-disabled:not-aria-disabled:not-aria-busy:hover:brightness-106 not-disabled:not-aria-disabled:not-aria-busy:hover:shadow-[var(--action-highlight),var(--action-fill-edge),var(--action-hover-shadow)] not-disabled:not-aria-disabled:not-aria-busy:active:brightness-100`,
  secondary: `${MOTION} ${PAPER} ${PAPER_SHADOW} ${SELECTED} shadow-[var(--action-paper-edge),var(--action-shadow)] not-disabled:not-aria-busy:hover:border-primary`,
  icon: `${MOTION} aria-expanded:border-primary aria-expanded:bg-[color-mix(in_oklab,var(--primary)_18%,var(--action-paper))] aria-expanded:text-foreground aria-expanded:shadow-[inset_0_2px_3px_var(--action-edge)] ${PAPER_SHADOW} ${SELECTED} w-target shrink-0 p-0 text-muted not-disabled:not-aria-busy:hover:border-line not-disabled:not-aria-busy:hover:bg-action-paper not-disabled:not-aria-busy:hover:text-action-ink not-disabled:not-aria-busy:active:border-line not-disabled:not-aria-busy:active:bg-action-paper not-disabled:not-aria-busy:active:text-action-ink`,
  link: "min-w-0 px-1 text-action-ink underline underline-offset-4 not-disabled:hover:text-primary not-disabled:hover:decoration-2",
  back: "min-w-0 gap-1 ps-0.5 pe-1.5 font-medium text-muted hover:text-foreground hover:underline",
  chip: `${MOTION} ${PAPER} rounded-full border-line-soft font-medium shadow-(--action-shadow) not-disabled:not-aria-busy:hover:border-primary aria-pressed:border-primary aria-pressed:bg-primary aria-pressed:text-on-primary data-add:border-dashed data-add:bg-transparent data-add:text-muted data-add:shadow-none`,
  row: `${LEFT_ALIGNED} ${ROW_HIGHLIGHT} flex gap-2.5 border-0 px-3 font-medium text-action-ink`,
  item: ITEM,
  // Words quoted from somewhere else, in a box marked along its start edge.
  excerpt: `${ITEM} border-s-2 border-line-soft`,
  // The tab at the edge of a side panel, which opens and closes it.
  "panel-tab":
    "m-0 h-panel-tab-height w-panel-tab-width shrink-0 cursor-pointer justify-center rounded-none rounded-ee-box border-0 border-line border-e border-b bg-side-panel-surface p-0 ps-(--line-width) text-foreground focus-visible:-outline-offset-(--focus-offset) hover:text-primary data-[side=right]:rounded-ee-none data-[side=right]:rounded-es-box data-[side=right]:border-e-0 data-[side=right]:border-s data-[side=right]:ps-0 data-[side=right]:pe-(--line-width) hover-capable:panel-heading-hover:text-primary",
  cell: "focus-visible:-outline-offset-(--focus-offset) w-full min-w-0 appearance-none p-0 font-body font-medium text-foreground text-sm tabular-nums",
};

const DANGER: Record<DangerVariant, string> &
  Partial<Record<ButtonVariant, string>> = {
  primary: "[--button-fill:var(--danger)] [--button-ink:var(--on-danger)]",
  secondary:
    "text-danger not-disabled:not-aria-busy:hover:border-danger not-disabled:not-aria-busy:hover:text-danger",
  icon: "not-disabled:not-aria-busy:hover:border-danger not-disabled:not-aria-busy:hover:text-danger not-disabled:not-aria-busy:active:border-danger not-disabled:not-aria-busy:active:text-danger",
  link: "text-danger not-disabled:hover:text-danger",
  row: "text-danger",
};

const COMPACT =
  "button-hit-area m-(--button-inset) min-h-(--action-small-size) min-w-(--action-small-size) gap-1.5 px-3 text-sm";

// Closes the bottom of the picture or panel it sits under, as wide as it is.
const ATTACHED =
  "w-full shrink-0 rounded-t-none border-t-0 px-2 text-sm focus-visible:-outline-offset-(--focus-offset)";

// Stacks the icon over the words on a phone, so a row of buttons fits a dock.
const DOCKED =
  "max-sm:flex-col max-sm:gap-0 max-sm:px-0.5 max-sm:text-xs max-sm:whitespace-nowrap";

// Shared styles and accessible state for buttons and links. Icon labels
// name their control. Callers may choose a tooltip with the title attribute.
function buttonAppearance({
  variant = "primary",
  size,
  tone,
  label,
  busy,
  pressed,
  attached,
  docked,
  className,
}: ButtonLook): ButtonAppearance {
  let compact = "";
  if (size === "sm") {
    compact = COMPACT;
    if (variant === "link") {
      compact += " px-1";
    } else if (variant === "icon") {
      compact += " w-(--action-small-size) px-0";
    }
  }

  const danger: string | undefined =
    tone === "danger" ? DANGER[variant] : undefined;
  return {
    className: mergeClasses(
      BUTTON_BASE,
      DISABLED,
      VARIANTS[variant],
      "aria-busy:cursor-progress aria-busy:before:button-spin",
      compact,
      danger,
      attached === true && ATTACHED,
      docked === true && DOCKED,
      className,
    ),
    "data-button": variant,
    "data-button-size": size,
    "aria-label": label,
    "aria-busy": busy,
    "aria-pressed": pressed,
  };
}

export type { DangerVariant, TextVariant };
export { BUTTON_BASE, buttonAppearance };
