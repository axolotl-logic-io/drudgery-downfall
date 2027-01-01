import type { PassageKind } from "@/domain/features/passages/passage.ts";
import type { Schedule } from "@/domain/features/schedules/schedule.ts";

interface TaskDraft {
  readonly text: string;
  readonly kind: PassageKind;
  readonly schedule: Schedule;
}

export type { TaskDraft };
