// The recurring task destinations Home and the task composer choose among: each
// task passage in an Active grimoire, and the passage chosen at first. The
// browser imports this module, so it imports nothing server-only.

import type { PassageId } from "@/domain/features/passages/passage.ts";
import type { TASK_PASSAGE_FIELDS } from "@/server/features/streaks/streak-add-reads.ts";
import type { Row } from "@/server/shared/db/read-rows.ts";

type StreakTaskPassage = Row<typeof TASK_PASSAGE_FIELDS>;

interface StreakTaskPassages {
  readonly choices: readonly StreakTaskPassage[];
  // Undefined without a choice.
  readonly defaultId: PassageId | undefined;
}

export type { StreakTaskPassage, StreakTaskPassages };
