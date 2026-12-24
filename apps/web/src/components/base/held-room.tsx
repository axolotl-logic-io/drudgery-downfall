"use client";

import type { JSX, ReactNode } from "react";
import { useHeldRoom } from "@/hooks/shared/use-held-room.ts";

// Holds room in the page for content that changes, such as a fight that ends,
// a task that leaves its list, or a form that a notice replaces. It keeps the
// most room its content has taken at its current width since the page opened,
// or since fresh changed, so when the content shrinks or goes away, nothing
// after it moves. It draws nothing itself, and its content keeps the spacing
// of the column around it.
function HeldRoom({
  fresh = "",
  children,
}: {
  // Changes when the user asks for other content, such as by searching, so
  // it holds only the room that content needs.
  readonly fresh?: string;
  readonly children: ReactNode;
}): JSX.Element {
  const { roomRef, contentRef } = useHeldRoom(fresh);
  return (
    <div
      data-held-room=""
      className="flex min-h-(--held-room-height) min-w-0 flex-col gap-inherit"
      ref={roomRef}
    >
      <div className="flex min-w-0 flex-col gap-inherit" ref={contentRef}>
        {children}
      </div>
    </div>
  );
}

export { HeldRoom };
