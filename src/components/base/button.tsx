"use client";

import type { ComponentProps, JSX, MouseEvent } from "react";
import {
  buttonAppearance,
  type DangerVariant,
  type TextVariant,
} from "@/components/base/button-appearance.ts";
import { Icon } from "@/components/base/icon.tsx";
import { useIsHydrated } from "@/hooks/shared/use-hydrated.ts";

type ButtonProps = Omit<
  ComponentProps<"button">,
  "aria-busy" | "aria-pressed"
> & {
  readonly busy?: boolean;
  readonly pressed?: boolean | undefined;
  readonly attached?: boolean;
  readonly docked?: boolean;
  readonly size?: "sm" | "md";
  readonly icon?: ComponentProps<typeof Icon>["name"];
} & (
    | { readonly variant: "icon"; readonly label: string }
    | { readonly variant?: TextVariant; readonly label?: never }
  ) &
  (
    | {
        readonly variant?: DangerVariant;
        readonly tone?: "danger" | undefined;
      }
    | {
        readonly variant: Exclude<TextVariant, DangerVariant>;
        readonly tone?: undefined;
      }
  );

// Cancels the click, so that it doesn't submit a form.
function ignorePress(event: MouseEvent): void {
  event.preventDefault();
  event.stopPropagation();
}

// Ordinary buttons wait for their handlers to hydrate. Submit buttons can
// submit immediately, while links use the same appearance without a hydration gate.
// A busy button ignores presses, so a second one can't repeat its work. It isn't
// disabled, which would drop its focus.
function Button({
  variant = "primary",
  size,
  tone,
  busy,
  pressed,
  attached,
  docked,
  label,
  icon,
  type = "button",
  children,
  className,
  disabled = false,
  onClick,
  ...props
}: ButtonProps): JSX.Element {
  const hydrated = useIsHydrated();
  const appearance = {
    ...buttonAppearance({
      variant,
      size,
      tone,
      label,
      busy,
      pressed,
      attached,
      docked,
      className,
    }),
    "aria-label": label ?? props["aria-label"],
  };
  const settling: "" | undefined =
    type === "button" && !hydrated ? "" : undefined;
  const isBusy = busy === true;
  return (
    <button
      {...props}
      {...appearance}
      type={type}
      data-settling={settling}
      aria-disabled={isBusy || props["aria-disabled"]}
      disabled={disabled || settling !== undefined}
      onClick={isBusy ? ignorePress : onClick}
    >
      {icon !== undefined && <Icon name={icon} />}
      {children}
    </button>
  );
}

export { Button };
