const TASK_EDIT_COPY = {
  edit: (label: string, text: string): string => `${label} “${text}”`,
  saving: "Saving…",
} as const;

export { TASK_EDIT_COPY };
