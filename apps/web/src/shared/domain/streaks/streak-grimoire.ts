// An Active quest's recurring tasks and its check-off history, for Home's
// table of streaks across quests. The browser imports this module, so it
// imports nothing server-only.

import type { GrimoireId } from "@/shared/domain/ids.ts";
import type {
  TaskHistory,
  TrackedTask,
} from "@/shared/domain/streaks/streaks.ts";

interface StreakGrimoire {
  readonly quest: { readonly id: GrimoireId; readonly name: string };
  readonly history: TaskHistory;
  readonly tasks: readonly TrackedTask[];
}

export type { StreakGrimoire };
