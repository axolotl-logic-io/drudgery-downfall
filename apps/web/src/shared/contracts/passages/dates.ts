// The dates Home's Coming Up and the date dialogs show, as the reads of dates
// give them. The browser imports this module, so it imports nothing
// server-only.

import type { GrimoireId } from "@/shared/domain/ids.ts";
import type { PassageId } from "@/shared/domain/passages/passage.ts";
import type { TaskId } from "@/shared/domain/passages/task.ts";
import type { LocalDate } from "@/shared/domain/streaks/streaks.ts";

// A date on Home: its text and day, its quest's today, and the quest it
// is in, which it links to.
interface ComingDate {
  readonly id: TaskId;
  readonly listId: PassageId;
  readonly text: string;
  readonly day: LocalDate;
  readonly today: LocalDate;
  readonly quest: { readonly id: GrimoireId; readonly name: string };
}

// A Dates list Home's Coming Up can add to, with its quest's today, which a
// new date starts on.
interface DatePassageChoice {
  readonly questId: GrimoireId;
  readonly grimoireName: string;
  readonly id: PassageId;
  readonly name: string;
  readonly today: LocalDate;
}

// The Dates lists Coming Up can add to, and the one its menu starts on.
interface DatePassageChoices {
  readonly choices: readonly DatePassageChoice[];
  readonly defaultPassage: PassageId | undefined;
}

export type { ComingDate, DatePassageChoice, DatePassageChoices };
