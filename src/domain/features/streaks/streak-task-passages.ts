import type { PassageId } from "@/domain/features/passages/passage.ts";
import type { TASK_PASSAGE_FIELDS } from "@/server/features/streaks/streak-add-reads.ts";
import type { Row } from "@/server/shared/db/read-rows.ts";

type StreakTaskPassage = Row<typeof TASK_PASSAGE_FIELDS>;

interface StreakTaskPassages {
  readonly choices: readonly StreakTaskPassage[];
  readonly defaultId: PassageId | undefined;
}

export type { StreakTaskPassage, StreakTaskPassages };
