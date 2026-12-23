import type { Cadence } from "@/domain/features/streaks/streaks.ts";

interface TaskDraft {
  readonly text: string;
  readonly cadence: Cadence | undefined;
}

type Refuse = (message: string) => void;

export type { Refuse, TaskDraft };
