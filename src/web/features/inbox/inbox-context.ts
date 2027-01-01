"use client";

import { createContext, use } from "react";
import type { InboxChange, InboxItem } from "@/domain/features/inbox/inbox-item.ts";

interface InboxState {
  readonly items: readonly InboxItem[];
  readonly showChange: (change: InboxChange) => void;
  readonly unsnoozeAll: () => void;
}

/** The first thing in the Inbox's list that can have focus. */
const FIRST_CONTROL = "[data-reorder-item] :is(input, a, button)";

const InboxContext = createContext<InboxState | undefined>(undefined);
InboxContext.displayName = "Inbox";

function useInboxItems(): InboxState {
  const inbox = use(InboxContext);
  if (inbox === undefined) {
    throw new Error("The Inbox needs an InboxItems around it.");
  }
  return inbox;
}

export { FIRST_CONTROL, InboxContext, useInboxItems };
