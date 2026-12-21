import type { GrimoireId } from "@/shared/domain/ids.ts";
import type {
  PassageId,
  PassageKind,
} from "@/shared/domain/passages/passage.ts";

interface GrimoireSearchGrimoire {
  readonly id: GrimoireId;
  readonly name: string;
  readonly shared: boolean;
  readonly life: boolean;
}

interface GrimoireSearchListPassage<Type extends PassageKind = PassageKind> {
  readonly id: PassageId;
  readonly name: string;
  readonly type: Type;
}

interface GrimoireSearchPassage extends GrimoireSearchListPassage {
  readonly quest: GrimoireSearchGrimoire;
  // Open tasks, upcoming dated tasks, unburied references, essay words,
  // or all tasks for Plain, Notes and Tallies.
  readonly size: number;
}

export type {
  GrimoireSearchGrimoire,
  GrimoireSearchListPassage,
  GrimoireSearchPassage,
};
