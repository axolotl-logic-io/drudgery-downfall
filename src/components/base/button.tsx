"use client";

import type { ComponentProps, JSX } from "react";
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

// Ordinary buttons wait for their handlers to hydrate. Submit buttons can
// submit immediately, while links use the same appearance without a hydration gate.
// A busy button is disabled, so a second press can't repeat its work. Disabling
// a button drops its focus. A button that needs to keep focus while it is busy
// passes aria-disabled, and its handler then ignores the presses.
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
  const isHeldBusy = busy === true && props["aria-disabled"] === undefined;
  return (
    <button
      {...props}
      {...appearance}
      type={type}
      data-settling={settling}
      disabled={disabled || isHeldBusy || settling !== undefined}
    >
      {icon !== undefined && <Icon name={icon} />}
      {children}
    </button>
  );
}

export { Button };
