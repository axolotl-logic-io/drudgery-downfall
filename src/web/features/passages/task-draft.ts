import type { PassageKind } from "@/domain/features/passages/passage.ts";
import type { Schedule } from "@/domain/features/schedules/schedule.ts";

interface TaskDraft {
  readonly text: string;
  readonly kind: PassageKind;
  readonly schedule: Schedule;
  /** The label's name, or null for an item without a label. */
  readonly label: string | null;
}

type Refuse = (message: string) => void;

export type { Refuse, TaskDraft };
