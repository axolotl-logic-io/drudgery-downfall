import type { Cadence } from "@/shared/domain/streaks/streaks.ts";

interface TaskDraft {
  readonly text: string;
  readonly cadence: Cadence | undefined;
}

type Refuse = (message: string) => void;

export type { Refuse, TaskDraft };
