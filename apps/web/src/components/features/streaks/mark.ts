import type { MarkChange } from "@/domain/features/streaks/streaks.ts";
import type { GrimoireId } from "@/domain/shared/ids.ts";

// One task's mark in one period in one grimoire, checked or unchecked.
interface Mark extends MarkChange {
  readonly grimoireId: GrimoireId;
}

export type { Mark };
