const GRIMOIRE_PANEL_COPY = {
  tabs: "Grimoire panel sections",
  tabNames: { essay: "Essay", notes: "Notes", timer: "Timer" },
  timeLeft: (phase: string, left: string): string =>
    `Timer: ${phase}, ${left} left`,
} as const;

export { GRIMOIRE_PANEL_COPY };
