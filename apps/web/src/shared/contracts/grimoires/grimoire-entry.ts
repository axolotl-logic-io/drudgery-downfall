import type { Grimoire } from "@/shared/contracts/grimoires/grimoire.ts";

// A grimoire on the Grimoires page, with its activity and counts.
interface GrimoireEntry {
  readonly quest: Grimoire;
  // The newest of the quest's start, a task added, or the user's own
  // activity in the quest.
  readonly lastActive: Date;
  // Its tasks not checked off now, in its task lists.
  readonly openTasks: number;
  readonly passageCount: number;
}

export type { GrimoireEntry };
