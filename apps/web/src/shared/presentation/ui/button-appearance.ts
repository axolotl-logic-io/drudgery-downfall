// The attributes that give a button or a link the look of a Button. A
// Server Component styles a link with these, since it has no handler to
// wait for. buttons.css reads the data attributes.

type TextVariant =
  | "primary"
  | "secondary"
  | "danger"
  | "link"
  | "back"
  | "chip"
  | "row"
  | "item"
  | "cell";

interface ButtonLook {
  readonly variant?: TextVariant | "icon";
  readonly size?: "sm" | "md" | undefined;
  readonly tone?: "danger" | undefined;
  readonly label?: string | undefined;
  readonly busy?: boolean | undefined;
  readonly pressed?: boolean | undefined;
  readonly title?: string | undefined;
}

interface ButtonAppearance {
  readonly "data-button": TextVariant | "icon";
  readonly "data-button-size": "sm" | "md" | undefined;
  readonly "data-button-tone": "danger" | undefined;
  readonly "aria-label": string | undefined;
  readonly "aria-busy": boolean | undefined;
  readonly "aria-pressed": boolean | undefined;
  readonly title: string | undefined;
}

// An icon button names itself with its label, which is also its tooltip.
function buttonAppearance({
  variant = "primary",
  size,
  tone,
  label,
  busy,
  pressed,
  title = label,
}: ButtonLook): ButtonAppearance {
  return {
    "data-button": variant,
    "data-button-size": size,
    "data-button-tone": tone,
    "aria-label": label,
    "aria-busy": busy,
    "aria-pressed": pressed,
    title,
  };
}

export type { ButtonAppearance, ButtonLook, TextVariant };
export { buttonAppearance };
