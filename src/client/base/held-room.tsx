"use client";

import type { JSX, ReactNode } from "react";
import { useHeldRoom } from "@/client/shared/use-held-room.ts";

function HeldRoom({ children }: { readonly children: ReactNode }): JSX.Element {
  const { roomRef, contentRef } = useHeldRoom();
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
