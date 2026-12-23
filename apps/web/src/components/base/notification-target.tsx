"use client";

import { type JSX, use } from "react";
import { MountContext } from "@/components/base/notification-mount.ts";

// Keep the same notification reachable when a modal makes the page inert.
function NotificationTarget({
  className,
}: {
  readonly className: string;
}): JSX.Element {
  return <div className={className} ref={use(MountContext)} />;
}

export { NotificationTarget };
