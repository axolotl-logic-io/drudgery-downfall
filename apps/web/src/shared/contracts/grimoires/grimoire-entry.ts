import type { Grimoire } from "@/shared/contracts/grimoires/grimoire.ts";

// A grimoire in the Library, with its activity and counts.
interface GrimoireEntry {
  readonly quest: Grimoire;
  // The newest of the quest's start, a spell added, or the user's own
  // activity in the quest.
  readonly lastActive: Date;
  // Its tasks not checked off now, in its task lists.
  readonly openTasks: number;
  readonly passageCount: number;
}

export type { GrimoireEntry };
