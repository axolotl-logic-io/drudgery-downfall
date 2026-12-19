// The recurring task destinations Home and the task composer choose among: each
// task list in an Active quest, and each cadence's default list. The browser
// imports this module, so it imports nothing server-only.

import type { GrimoireId } from "@/shared/domain/ids.ts";
import type { PassageId } from "@/shared/domain/passages/passage.ts";
import type { Cadence } from "@/shared/domain/streaks/streaks.ts";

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

export type { StreakTaskPassage, StreakTaskPassages };
