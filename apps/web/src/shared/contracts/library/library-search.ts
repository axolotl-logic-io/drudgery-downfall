import type { GrimoireId } from "@/shared/domain/ids.ts";
import type {
  PassageId,
  PassageKind,
} from "@/shared/domain/passages/passage.ts";

interface LibraryGrimoire {
  readonly id: GrimoireId;
  readonly name: string;
  readonly shared: boolean;
  readonly life: boolean;
}

interface LibrarySpellPassage<Type extends PassageKind = PassageKind> {
  readonly id: PassageId;
  readonly name: string;
  readonly type: Type;
}

interface LibraryPassage extends LibrarySpellPassage {
  readonly quest: LibraryGrimoire;
  // Open tasks, upcoming prophecies, unburied references, essay words,
  // or all spells for Plain, Notes and Tallies.
  readonly size: number;
}

export type { LibraryGrimoire, LibraryPassage, LibrarySpellPassage };
