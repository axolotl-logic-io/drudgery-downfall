// What a search across the user's grimoires finds, as the Grimoires page
// shows it.
import type { Grimoire } from "@/domain/features/grimoires/grimoire.ts";
import type { MoveGrimoire } from "@/domain/features/passages/move-choices.ts";
import type { Passage } from "@/domain/features/passages/passage.ts";
import type { Task, TaskId } from "@/domain/features/passages/task.ts";
import type { TallyGrimoire } from "@/domain/features/tallies/tally.ts";

type GrimoireSearchGrimoire = Pick<
  Grimoire,
  "id" | "name" | "life" | "status" | "sharing"
>;

// A grimoire whose name matches.
interface GrimoireNameMatch {
  readonly quest: GrimoireSearchGrimoire;
  readonly resting: boolean;
}

// A passage whose name matches, or with a task or tally whose text does.
interface PassageMatch {
  readonly quest: GrimoireSearchGrimoire;
  readonly list: Passage;
  // The matching tasks. Without one, the passage matches by its name alone,
  // and its contents, tallies and move choices are left out.
  readonly matches: readonly TaskId[];
  // Every task of the passage, which a changed task's text is checked against.
  readonly contents: readonly Task[];
  readonly tallies: TallyGrimoire | undefined;
  readonly moveGrimoires: readonly MoveGrimoire[];
}

interface GrimoireSearch {
  readonly grimoires: readonly GrimoireNameMatch[];
  // Those whose names match, then the others.
  readonly passages: readonly PassageMatch[];
}

export type {
  GrimoireNameMatch,
  GrimoireSearch,
  GrimoireSearchGrimoire,
  PassageMatch,
};
