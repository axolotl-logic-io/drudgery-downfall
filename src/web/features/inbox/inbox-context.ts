"use client";

import { createContext, use } from "react";
import type {
  InboxChange,
  InboxTask,
} from "@/domain/features/inbox/inbox-task.ts";

interface InboxState {
  readonly tasks: readonly InboxTask[];
  readonly showChange: (change: InboxChange) => void;
  readonly unsnoozeAll: () => void;
}

const InboxContext = createContext<InboxState | undefined>(undefined);
InboxContext.displayName = "Inbox";

function useInboxTasks(): InboxState {
  const inbox = use(InboxContext);
  if (inbox === undefined) {
    throw new Error("The Inbox needs an InboxTasks around it.");
  }
  return inbox;
}

export { InboxContext, useInboxTasks };
