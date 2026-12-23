// The grimoires and passages a task or passage can move to, as the move dialogs
// show them. The browser imports this module, so it imports nothing
// server-only.

import type { GrimoireSharing } from "@/domain/features/grimoires/membership.ts";
import type { Passage } from "@/domain/features/passages/passage.ts";
import type { GrimoireId } from "@/domain/shared/ids.ts";

// A grimoire a move can name, with its passages that hold tasks.
interface MoveGrimoire {
  readonly id: GrimoireId;
  readonly name: string;
  readonly active: boolean;
  readonly sharing: GrimoireSharing;
  readonly nextTaskNumber: number;
  readonly passages: readonly Passage[];
}

// A passage a move can name, with the grimoire it is in.
interface MovePassage {
  readonly grimoire: MoveGrimoire;
  readonly passage: Passage;
}

export type { MoveGrimoire, MovePassage };
