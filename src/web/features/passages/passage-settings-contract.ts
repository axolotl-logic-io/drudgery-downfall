import type { EssayAddress } from "@/domain/features/essays/essay-address.ts";
import type { GoalId } from "@/domain/shared/ids.ts";
import type { GoalChoice } from "@/web/features/goals/goal-option.ts";

/** A goal that an essay can move to. */
type MoveDestination = GoalChoice & { readonly id: GoalId };

interface EssaySettings {
  readonly essay: EssayAddress;
  readonly title: string;
  readonly wordGoal: number | null;
  readonly workDays: readonly number[];
  readonly goalName: string;
  readonly destinations: readonly MoveDestination[];
}

export type { EssaySettings, MoveDestination };
