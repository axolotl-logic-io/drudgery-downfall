const INBOX_COPY = {
  heading: "Inbox",
  empty: "Your Inbox is empty.",
  snooze: "Snooze",
  snoozeTask: (text: string): string => `Snooze “${text}” until tomorrow`,
  snoozed: (text: string): string => `Snoozed “${text}” until tomorrow.`,
  unsnoozed: (text: string): string => `“${text}” is back in your Inbox.`,
  unsnoozeAll: "Unsnooze all",
  unsnoozedAll: "Your snoozed tasks are back in your Inbox.",
  failed: "The change to your Inbox couldn’t be saved. Try again.",
  unavailable:
    "That task can’t be snoozed. It may have been removed, or its grimoire may have been deleted.",
} as const;

export { INBOX_COPY };
