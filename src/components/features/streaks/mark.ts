import type { MarkChange } from "@/domain/features/streaks/streaks.ts";
import type { GrimoireId } from "@/domain/shared/ids.ts";

interface Mark extends MarkChange {
  readonly grimoireId: GrimoireId;
}

export type { Mark };
