import type { GoalSharing } from "@/domain/features/goals/membership.ts";
import type { GoalFields } from "@/server/features/goals/goal-reads.ts";
import type { Row } from "@/server/shared/db/read-rows.ts";

interface Goal extends Omit<Row<GoalFields>, "motivation"> {
  readonly motivation?: string | undefined;
  readonly sharing: GoalSharing;
}

export type { Goal };
