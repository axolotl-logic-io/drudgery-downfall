// The quests and lists a list item or list can move to, as the move dialogs
// show them. The browser imports this module, so it imports nothing
// server-only.

import type { GrimoireSharing } from "@/shared/contracts/grimoires/membership.ts";
import type { Passage } from "@/shared/contracts/passages/passage.ts";
import type { GrimoireId } from "@/shared/domain/ids.ts";
import type { LocalDate } from "@/shared/domain/streaks/streaks.ts";

// A quest a move can name, with its lists that hold items.
interface MoveGrimoire {
  readonly id: GrimoireId;
  readonly name: string;
  readonly active: boolean;
  readonly sharing: GrimoireSharing;
  readonly nextTaskNumber: number;
  readonly today: LocalDate;
  readonly passages: readonly Passage[];
}

// A list a move can name, with the quest it is in.
interface MovePassage {
  readonly quest: MoveGrimoire;
  readonly list: Passage;
}

export type { MoveGrimoire, MovePassage };
