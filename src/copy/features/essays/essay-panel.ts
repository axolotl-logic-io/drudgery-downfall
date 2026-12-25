const ESSAY_PANEL_COPY = {
  label: "Essay panel",
  open: "Open Essay panel",
  close: "Close Essay panel",
  tabs: "Essay panel sections",
  tabNames: { essay: "Essay", notes: "Notes", timer: "Timer" },
  timeLeft: (phase: string, left: string): string =>
    `Timer: ${phase}, ${left} left`,
} as const;

export { ESSAY_PANEL_COPY };
