import type { Route } from "next";
import type { PinChanger } from "@/components/features/passages/passage-summary.ts";
import type { MoveGrimoire } from "@/domain/features/passages/move-choices.ts";
import type { Passage } from "@/domain/features/passages/passage.ts";
import type { Task, TaskId } from "@/domain/features/passages/task.ts";
import type { TallyGrimoire } from "@/domain/features/tallies/tally.ts";
import type { GrimoireId } from "@/domain/shared/ids.ts";

interface PassageData {
  readonly grimoireId: GrimoireId;
  readonly passage: Passage;
  readonly contents: readonly Task[];
  readonly moveGrimoires: readonly MoveGrimoire[];
  readonly tallies?: TallyGrimoire | undefined;
}

// Where a passage's tasks show, and what each place adds to them.
type PassageView =
  | { readonly view: "page" }
  | {
      readonly view: "matches";
      readonly query: string;
      readonly matches: readonly TaskId[];
    }
  | {
      readonly view: "pinned";
      readonly href: Route;
      readonly onPin: PinChanger;
    };

type PassageProps = PassageData & PassageView;

// A dialog for one of the passage's tasks. Focus returns to opener once it
// closes.
interface TaskDialogChoice {
  readonly kind: "edit" | "split" | "move";
  readonly task: Task;
  readonly opener: HTMLElement;
}

// The dialog open in a passage: one of a task's, or the one that adds a task.
type PassageDialog =
  | TaskDialogChoice
  | {
      readonly kind: "add";
      readonly task?: undefined;
      readonly opener?: undefined;
    };

export type { PassageData, PassageDialog, PassageProps, TaskDialogChoice };
