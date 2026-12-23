"use client";

import type { JSX, ReactNode } from "react";
import { useHeldRoom } from "@/hooks/shared/use-held-room.ts";

// Where feedback shows once the page has loaded: the notices a part of the
// page gives after an action (an Alert for a problem, FormStatus for a
// result), together with the content around them that they replace, such
// as the form that saved or the list item that left. The slot keeps the
// most room its content has taken since the page opened, or since fresh
// changed, so when a notice takes the place of content that leaves at the
// same moment, or goes away, nothing after the slot moves. Its content
// keeps the spacing of the column around it.
function NoticeSlot({
  fresh = "",
  children,
}: {
  // Changes when the user asks for other content, such as by searching, so
  // the slot takes only the room that content needs.
  readonly fresh?: string;
  readonly children: ReactNode;
}): JSX.Element {
  const { slotRef, contentRef } = useHeldRoom(fresh);
  return (
    <div
      data-notice-slot=""
      className="flex min-h-(--notice-slot-height) min-w-0 flex-col gap-inherit"
      ref={slotRef}
    >
      <div className="flex min-w-0 flex-col gap-inherit" ref={contentRef}>
        {children}
      </div>
    </div>
  );
}

export { NoticeSlot };
