import type { Route } from "next";
import type { MoveGoal } from "@/domain/features/passages/move-choices.ts";
import type { Passage } from "@/domain/features/passages/passage.ts";
import type { Task, TaskId } from "@/domain/features/passages/task.ts";
import type { TallyGoal } from "@/domain/features/tallies/tally.ts";
import type { GoalId } from "@/domain/shared/ids.ts";
import type { PinChanger } from "@/web/features/passages/passage-summary.ts";

interface PassageData {
  readonly goalId: GoalId;
  readonly passage: Passage;
  readonly contents: readonly Task[];
  readonly moveGoals: readonly MoveGoal[];
  readonly tallies?: TallyGoal | undefined;
}

type PassageView =
  | { readonly view: "page" }
  /** A part of the goal's page, which has everything that isn't done. */
  | { readonly view: "section" }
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

interface TaskDialogChoice {
  readonly kind: "edit" | "split" | "move";
  readonly task: Task;
  readonly opener: HTMLElement;
}

type PassageDialog =
  | TaskDialogChoice
  | {
      readonly kind: "add";
      readonly task?: undefined;
      readonly label?: string;
      readonly opener?: HTMLElement;
    };

export type { PassageData, PassageDialog, PassageProps, TaskDialogChoice };
