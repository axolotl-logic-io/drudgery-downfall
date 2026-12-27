import type { PassageId } from "@/domain/features/passages/passage.ts";
import type { Cadence } from "@/domain/features/streaks/streaks.ts";

type QuickAddStep = "task" | "grimoire" | "passage";

const QUICK_ADD_STEPS: readonly QuickAddStep[] = [
  "task",
  "grimoire",
  "passage",
];

const NEW_PASSAGE = "new";
type PassageChoice = PassageId | typeof NEW_PASSAGE;

const ONE_OFF = "one-off";
type RepeatChoice = Cadence | typeof ONE_OFF;

export type { PassageChoice, QuickAddStep, RepeatChoice };
export { NEW_PASSAGE, ONE_OFF, QUICK_ADD_STEPS };
