const QUEST_SIDEBAR_COPY = {
  // The grimoire panel's folder tabs.
  tabs: "Grimoire panel sections",
  tabNames: { essay: "Essay", timer: "Timer" },
  // The shortcut to the Timer tab while the Timer runs.
  timeLeft: (phase: string, left: string): string =>
    `Timer: ${phase}, ${left} left`,
};

export { QUEST_SIDEBAR_COPY };
