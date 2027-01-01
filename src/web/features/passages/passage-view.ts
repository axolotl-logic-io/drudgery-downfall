import type { RefObject } from "react";
import type { MoveGoal } from "@/domain/features/passages/move-choices.ts";
import type { Passage } from "@/domain/features/passages/passage.ts";
import type { Task } from "@/domain/features/passages/task.ts";
import type { GoalId } from "@/domain/shared/ids.ts";

interface PassageData {
  readonly goalId: GoalId;
  readonly passage: Passage;
  readonly contents: readonly Task[];
  readonly moveGoals: readonly MoveGoal[];
}

/** A part of the goal's page, which has everything that isn't done. */
interface PassageProps extends PassageData {
  /** The button that adds an item. It gets focus when the last item leaves. */
  readonly addRef: RefObject<HTMLButtonElement | null>;
}

interface TaskDialogChoice {
  readonly kind: "edit" | "split" | "move";
  readonly task: Task;
  readonly opener: HTMLElement;
}

export type { PassageData, PassageProps, TaskDialogChoice };
