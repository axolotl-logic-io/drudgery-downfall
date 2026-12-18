"use client";

import { Slot } from "radix-ui";
import type { ComponentProps, JSX } from "react";
import { useHydrated } from "@/client/shared/use-hydrated.ts";
import {
  buttonAppearance,
  type TextVariant,
} from "@/shared/presentation/ui/button-appearance.ts";
import { Icon } from "@/shared/presentation/ui/icon.tsx";

type ButtonProps = Omit<
  ComponentProps<"button">,
  "aria-busy" | "aria-pressed"
> & {
  readonly busy?: boolean;
  readonly pressed?: boolean | undefined;
  readonly size?: "sm" | "md";
  readonly tone?: "danger" | undefined;
} & (
    | { readonly variant: "icon"; readonly label: string }
    | { readonly variant?: TextVariant; readonly label?: never }
  ) &
  (
    | { readonly asChild: true; readonly icon?: never }
    | {
        readonly asChild?: false;
        readonly icon?: ComponentProps<typeof Icon>["name"];
      }
  );

// Ordinary buttons wait for their handlers to hydrate. Submit buttons can
// submit immediately, and a slotted link keeps its native navigation.
function Button({
  variant = "primary",
  size,
  tone,
  busy,
  pressed,
  asChild,
  label,
  icon,
  title = label,
  type = "button",
  children,
  ...props
}: ButtonProps): JSX.Element {
  const hydrated = useHydrated();
  const appearance = {
    ...buttonAppearance({ variant, size, tone, label, busy, pressed, title }),
    "aria-label": label ?? props["aria-label"],
  };
  if (asChild === true) {
    return (
      <Slot.Root {...props} {...appearance}>
        {children}
      </Slot.Root>
    );
  }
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
