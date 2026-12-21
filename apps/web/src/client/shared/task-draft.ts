import type { Cadence, LocalDate } from "@/shared/domain/streaks/streaks.ts";

interface TaskDraft {
  readonly text: string;
  readonly cadence: Cadence | undefined;
  readonly day: LocalDate | undefined;
}

type Refuse = (message: string) => void;

export type { Refuse, TaskDraft };
