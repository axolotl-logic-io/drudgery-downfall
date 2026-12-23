"use client";

import type { ComponentProps, JSX } from "react";
import {
  buttonAppearance,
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
  readonly size?: "sm" | "md";
  readonly tone?: "danger" | undefined;
} & (
    | { readonly variant: "icon"; readonly label: string }
    | { readonly variant?: TextVariant; readonly label?: never }
  ) & { readonly icon?: ComponentProps<typeof Icon>["name"] };

// Ordinary buttons wait for their handlers to hydrate. Submit buttons can
// submit immediately, while links use the same appearance without a hydration gate.
function Button({
  variant = "primary",
  size,
  tone,
  busy,
  pressed,
  attached,
  label,
  icon,
  type = "button",
  children,
  className,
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
      className,
    }),
    "aria-label": label ?? props["aria-label"],
  };
  let settling: "" | undefined;
  if (type === "button" && !hydrated) {
    settling = "";
  }
  return (
    <button
      {...props}
      {...appearance}
      type={type}
      data-settling={settling}
      disabled={props.disabled === true || settling !== undefined}
    >
      {icon !== undefined && <Icon name={icon} />}
      {children}
    </button>
  );
}

export { Button };
