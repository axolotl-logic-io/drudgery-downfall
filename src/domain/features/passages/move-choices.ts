import type { GrimoireSharing } from "@/domain/features/grimoires/membership.ts";
import type { Passage } from "@/domain/features/passages/passage.ts";
import type { GrimoireId } from "@/domain/shared/ids.ts";

interface MoveGrimoire {
  readonly id: GrimoireId;
  readonly name: string;
  readonly active: boolean;
  readonly sharing: GrimoireSharing;
  readonly nextTaskNumber: number;
  readonly passages: readonly Passage[];
}

interface MovePassage {
  readonly grimoire: MoveGrimoire;
  readonly passage: Passage;
}

export type { MoveGrimoire, MovePassage };
