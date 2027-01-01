"use client";

import { createContext, use } from "react";
import type { InboxChange, InboxItem } from "@/domain/features/inbox/inbox-item.ts";

interface InboxState {
  readonly items: readonly InboxItem[];
  readonly showChange: (change: InboxChange) => void;
  readonly unsnoozeAll: () => void;
}

/** The row of an item, or the first row. A habit's row is in a table, and the others are in a list. */
function inboxRow(list: ParentNode | null | undefined, id?: string): Element | null | undefined {
  return list?.querySelector(
    id === undefined
      ? "[data-habit-row], [data-reorder-item]"
      : `[data-habit-row="${id}"], [data-reorder-item="${id}"]`,
  );
}

/** What checks an item off, or a habit's square for today, or else its first link. */
function mainControl(list: ParentNode | null | undefined, id?: string): HTMLElement | null {
  const row = inboxRow(list, id);
  return (
    row?.querySelector<HTMLElement>("input, [data-today=true] button") ??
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

export { InboxContext, inboxRow, mainControl, useInboxItems };
