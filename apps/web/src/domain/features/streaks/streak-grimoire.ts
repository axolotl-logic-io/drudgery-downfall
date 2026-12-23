// An Active grimoire's recurring tasks and its check-off history, for Home's
// table of streaks across grimoires. The browser imports this module, so it
// imports nothing server-only.

import type {
  TaskHistory,
  TrackedTask,
} from "@/domain/features/streaks/streaks.ts";
import type { GrimoireId } from "@/domain/shared/ids.ts";

interface StreakGrimoire {
  readonly grimoire: { readonly id: GrimoireId; readonly name: string };
  readonly history: TaskHistory;
  readonly tasks: readonly TrackedTask[];
}

export type { StreakGrimoire };
