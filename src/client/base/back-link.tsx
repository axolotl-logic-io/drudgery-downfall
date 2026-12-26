import Link from "next/link";
import type { ComponentPropsWithRef, JSX } from "react";
import { buttonAppearance } from "@/client/base/button-appearance.ts";
import { Icon } from "@/client/base/icon.tsx";

function BackLink({
  children,
  className = "",
  ...props
}: Omit<ComponentPropsWithRef<typeof Link>, "children"> & {
  readonly children: string;
}): JSX.Element {
  return (
    <Link
      {...buttonAppearance({
        variant: "back",
        className: `self-start ${className}`,
      })}
      {...props}
    >
      <Icon name="chevron-left" className="size-4" line="glyph" />
      <span className="min-w-0 wrap-anywhere">{children}</span>
    </Link>
  );
}

export { BackLink };
