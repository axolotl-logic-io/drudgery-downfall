import type { Grimoire } from "@/domain/features/grimoires/grimoire.ts";
import type { MoveGrimoire } from "@/domain/features/passages/move-choices.ts";
import type { Passage } from "@/domain/features/passages/passage.ts";
import type { Task, TaskId } from "@/domain/features/passages/task.ts";
import type { TallyGrimoire } from "@/domain/features/tallies/tally.ts";

type GrimoireSearchGrimoire = Pick<
  Grimoire,
  "id" | "name" | "status" | "sharing"
>;

interface GrimoireNameMatch {
  readonly grimoire: GrimoireSearchGrimoire;
  readonly resting: boolean;
}

interface PassageMatch {
  readonly grimoire: GrimoireSearchGrimoire;
  readonly passage: Passage;
  readonly matches: readonly TaskId[];
  readonly contents: readonly Task[];
  readonly tallies: TallyGrimoire | undefined;
  readonly moveGrimoires: readonly MoveGrimoire[];
}

interface GrimoireSearch {
  readonly grimoires: readonly GrimoireNameMatch[];
  readonly passages: readonly PassageMatch[];
}

export type {
  GrimoireNameMatch,
  GrimoireSearch,
  GrimoireSearchGrimoire,
  PassageMatch,
};
