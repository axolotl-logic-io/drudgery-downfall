import type { Grimoire } from "@/domain/features/grimoires/grimoire.ts";

interface GrimoireEntry {
  readonly grimoire: Grimoire;
  readonly lastActive: Date;
  readonly openTasks: number;
  readonly passageCount: number;
}

export type { GrimoireEntry };
