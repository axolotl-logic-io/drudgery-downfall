const GRIMOIRE_PANEL_COPY = {
  // The grimoire panel's folder tabs.
  tabs: "Grimoire panel sections",
  tabNames: { essay: "Essay", notes: "Notes", timer: "Timer" },
  // The shortcut to the Timer tab while the Timer runs.
  timeLeft: (phase: string, left: string): string =>
    `Timer: ${phase}, ${left} left`,
} as const;

export { GRIMOIRE_PANEL_COPY };
