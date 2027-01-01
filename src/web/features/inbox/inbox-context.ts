"use client";

import { createContext, use } from "react";
import type { InboxChange, InboxItem } from "@/domain/features/inbox/inbox-item.ts";

interface InboxState {
  readonly items: readonly InboxItem[];
  readonly showChange: (change: InboxChange) => void;
  readonly unsnoozeAll: () => void;
}

/** What checks an item off or adds a time to it, or else its first link. */
function mainControl(list: ParentNode | null | undefined, id?: string): HTMLElement | null {
  const row = list?.querySelector(
    id === undefined ? "[data-reorder-item]" : `[data-reorder-item="${id}"]`,
  );
  return (
    row?.querySelector<HTMLElement>("input, [data-add-time]") ??
    row?.querySelector<HTMLElement>("a, button") ??
    null
  );
}

const InboxContext = createContext<InboxState | undefined>(undefined);
InboxContext.displayName = "Inbox";

function useInboxItems(): InboxState {
  const inbox = use(InboxContext);
  if (inbox === undefined) {
    throw new Error("The Inbox needs an InboxItems around it.");
  }
  return inbox;
}

export { InboxContext, mainControl, useInboxItems };
