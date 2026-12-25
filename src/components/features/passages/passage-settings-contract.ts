import type { EssayAddress } from "@/domain/features/essays/essay-address.ts";
import type { MoveGrimoire } from "@/domain/features/passages/move-choices.ts";
import type { Passage } from "@/domain/features/passages/passage.ts";
import type { ZoteroPassage } from "@/domain/features/zotero/zotero-passage.ts";
import type { GrimoireId } from "@/domain/shared/ids.ts";

interface ListPassageSettings {
  readonly grimoireId: GrimoireId;
  readonly passage: Passage;
  // The grimoires the passage can move to, its own among them.
  readonly grimoires: readonly MoveGrimoire[];
  // How many tasks the passage holds, for the move's notice.
  readonly count: number;
}

interface EssaySettings {
  readonly essay: EssayAddress;
  readonly title: string;
  readonly wordGoal: number | null;
}

interface ZoteroSettings {
  readonly grimoireId: GrimoireId;
  readonly zotero: ZoteroPassage;
}

// What a passage's settings start from, for each kind of passage.
type Settings = ListPassageSettings | EssaySettings | ZoteroSettings;

export type { EssaySettings, ListPassageSettings, Settings, ZoteroSettings };
