"use client";

import { type JSX, use } from "react";
import { MountContext } from "@/client/base/notification-mount.ts";

function NotificationTarget({
  className,
}: {
  readonly className: string;
}): JSX.Element {
  return <div className={className} ref={use(MountContext)} />;
}

export { NotificationTarget };
