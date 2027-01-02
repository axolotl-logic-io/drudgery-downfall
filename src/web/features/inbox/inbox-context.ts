"use client";

import { createContext, use } from "react";
import type { InboxChange, InboxItem } from "@/domain/features/inbox/inbox-item.ts";

interface InboxState {
  readonly items: readonly InboxItem[];
  readonly showChange: (change: InboxChange) => void;
  readonly unsnoozeAll: () => void;
}

/** The row of an item, or the first item's row. */
function inboxRow(list: ParentNode | null | undefined, id?: string): Element | null | undefined {
  return list?.querySelector(id === undefined ? "[data-inbox-row]" : `[data-inbox-row="${id}"]`);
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

/** What snoozes an item: its button, or the menu that has the choice on a phone. */
function snoozeControl(list: ParentNode | null | undefined, id: string): HTMLElement | undefined {
  const controls = inboxRow(list, id)?.querySelectorAll<HTMLElement>("[data-row-actions] button");
  return [...(controls ?? [])].find((control) => control.checkVisibility());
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

export { InboxContext, mainControl, snoozeControl, useInboxItems };
