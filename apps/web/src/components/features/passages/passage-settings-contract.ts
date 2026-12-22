import type { EssayAddress } from "@/domain/essays/essay-address.ts";
import type { GrimoireId } from "@/domain/ids.ts";
import type { MoveGrimoire } from "@/domain/passages/move-choices.ts";
import type { Passage } from "@/domain/passages/passage.ts";
import type { ZoteroPassage } from "@/domain/zotero/zotero-passage.ts";

interface ListPassageSettings {
  readonly questId: GrimoireId;
  readonly list: Passage;
  // The quests the list can move to, its own among them.
  readonly quests: readonly MoveGrimoire[];
  // How many items the list holds, for the move's notice.
  readonly count: number;
}

interface ZoteroSettings {
  readonly questId: GrimoireId;
  readonly zotero: ZoteroPassage;
}

// What a passage's settings start from, for each kind of passage.
type Settings =
  | ListPassageSettings
  | {
      readonly essay: EssayAddress;
      readonly title: string;
      readonly wordGoal: number | null;
    }
  | ZoteroSettings;

export type { ListPassageSettings, Settings, ZoteroSettings };
