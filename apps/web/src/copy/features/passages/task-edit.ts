const TASK_EDIT_COPY = {
  // The edit button's name keeps the text it shows (WCAG 2.5.3).
  edit: (label: string, text: string): string => `${label} “${text}”`,
  saving: "Saving…",
} as const;

export { TASK_EDIT_COPY };
