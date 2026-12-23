import type { PassageId } from "@/domain/features/passages/passage.ts";
import type { LocalDate } from "@/domain/features/streaks/streaks.ts";

interface EssayToolsView {
  readonly id: PassageId;
  readonly title: string;
  readonly count: number;
  readonly wordGoal: number | null;
  readonly paragraphCount: number;
  readonly days: readonly {
    readonly date: LocalDate;
    readonly total: number;
  }[];
  readonly today: LocalDate;
}

export type { EssayToolsView };
