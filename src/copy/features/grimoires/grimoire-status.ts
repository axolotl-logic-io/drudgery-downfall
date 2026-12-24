const GRIMOIRE_STATUS_COPY = {
  // The tag of a deleted grimoire. One that isn’t deleted has no tag.
  deletedTag: "Deleted",
  delete: "Delete",
  restore: "Restore",
  deleted: "The grimoire is deleted.",
  restored: "The grimoire is restored.",
  failed: "The grimoire couldn’t be updated. Try again.",
} as const;

export { GRIMOIRE_STATUS_COPY };
