import type { Monster } from "@/domain/features/fights/monsters.ts";
import type { LocalDate } from "@/domain/features/streaks/streaks.ts";

interface BestiaryRecord {
  readonly count: number;
  readonly date: LocalDate;
}

interface BestiaryRow {
  readonly monster: Monster;
  readonly locked: boolean;
  readonly slayings: BestiaryRecord | undefined;
  readonly mastery: number | undefined;
}

interface Bestiary {
  readonly total: number;
  readonly rows: readonly BestiaryRow[];
}

export type { Bestiary, BestiaryRecord, BestiaryRow };
