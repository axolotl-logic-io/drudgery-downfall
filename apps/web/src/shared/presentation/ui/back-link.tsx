import Link from "next/link";
import type { ComponentPropsWithRef, JSX } from "react";
import { Icon } from "@/shared/presentation/ui/icon.tsx";
import { buttonAppearance } from "./button-appearance.ts";

function BackLink({
  children,
  className = "",
  ...props
}: Omit<ComponentPropsWithRef<typeof Link>, "children"> & {
  readonly children: string;
}): JSX.Element {
  return (
    <Link
      {...props}
      {...buttonAppearance({
        variant: "back",
        className: `self-start ${className}`,
      })}
    >
      <Icon name="chevron-left" className="size-4" line="glyph" />
      <span className="wrap-anywhere min-w-0">{children}</span>
    </Link>
  );
}

export { BackLink };
