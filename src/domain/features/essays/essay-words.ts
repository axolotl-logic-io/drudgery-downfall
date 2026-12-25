import type { LocalDate } from "@/domain/shared/local-date.ts";

interface EssayToolsView {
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
