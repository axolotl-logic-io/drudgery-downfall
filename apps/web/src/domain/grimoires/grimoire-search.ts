import type { GrimoireId } from "@/domain/ids.ts";
import type { PassageId, PassageKind } from "@/domain/passages/passage.ts";

interface GrimoireSearchGrimoire {
  readonly id: GrimoireId;
  readonly name: string;
  readonly shared: boolean;
  readonly life: boolean;
}

interface GrimoireSearchPassage {
  readonly id: PassageId;
  readonly name: string;
  readonly type: PassageKind;
  readonly quest: GrimoireSearchGrimoire;
  // Open tasks, unburied references, essay words, or all tallies.
  readonly size: number;
}

export type { GrimoireSearchGrimoire, GrimoireSearchPassage };
