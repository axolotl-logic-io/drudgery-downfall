const QUEST_STATUS_COPY = {
  labels: { active: "Active", deleted: "Deleted" },
  delete: "Delete",
  restore: "Restore",
  failed: "The quest couldn’t be updated. Try again.",
} as const;

export { QUEST_STATUS_COPY };
