import type { GoalListEntry } from "@/domain/features/goals/goal-list.ts";
import type { GoalPin } from "@/domain/features/goals/goal-pin.ts";
import type { GoalSearch } from "@/domain/features/goals/goal-search.ts";
import type { Label } from "@/domain/features/passages/label.ts";
import type { PassageId } from "@/domain/features/passages/passage.ts";
import type { TallyGoal } from "@/domain/features/tallies/tally.ts";
import type { GoalId } from "@/domain/shared/ids.ts";
import type { PassageSummary } from "@/shared/features/passages/passage-summary.ts";

interface GoalFolio {
  readonly id: GoalId;
  readonly passages: readonly PassageSummary[];
  readonly defaultPassages: readonly PassageId[];
  readonly tallies: TallyGoal | undefined;
  readonly labels: readonly Label[];
}

interface GoalsBrowsing {
  readonly entries: readonly GoalListEntry[];
  readonly pins: readonly GoalPin[];
  readonly folios: readonly GoalFolio[];
}

interface GoalsProps {
  readonly query: string;
  readonly browsing: GoalsBrowsing | undefined;
  readonly found: GoalSearch | undefined;
}

export type { GoalFolio, GoalsBrowsing, GoalsProps };
