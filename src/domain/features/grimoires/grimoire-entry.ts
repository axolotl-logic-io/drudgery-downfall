import type { Grimoire } from "@/domain/features/grimoires/grimoire.ts";

// A grimoire on the Grimoires page, with its activity and counts.
interface GrimoireEntry {
  readonly grimoire: Grimoire;
  // The newest of the grimoire's start, a task added, or the user's own
  // activity in the grimoire.
  readonly lastActive: Date;
  // Its tasks not checked off now, in its task passages.
  readonly openTasks: number;
  readonly passageCount: number;
}

export type { GrimoireEntry };
