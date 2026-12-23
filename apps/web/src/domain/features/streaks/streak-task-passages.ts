// The recurring task destinations Home and the task composer choose among: each
// task list in an Active quest, and each cadence's default list. The browser
// imports this module, so it imports nothing server-only.

import type { PassageId } from "@/domain/features/passages/passage.ts";
import type { Cadence } from "@/domain/features/streaks/streaks.ts";
import type { GrimoireId } from "@/domain/shared/ids.ts";

interface StreakTaskPassage {
  readonly questId: GrimoireId;
  readonly grimoireName: string;
  readonly id: PassageId;
  readonly name: string;
}

interface StreakTaskPassages {
  readonly choices: readonly StreakTaskPassage[];
  readonly defaults: Readonly<Partial<Record<Cadence, PassageId>>>;
}

export type { StreakTaskPassages };
