import type { EssayAddress } from "@/domain/features/essays/essay-address.ts";
import type { MoveGrimoire } from "@/domain/features/passages/move-choices.ts";
import type { Passage } from "@/domain/features/passages/passage.ts";
import type { ZoteroPassage } from "@/domain/features/zotero/zotero-passage.ts";
import type { GrimoireId } from "@/domain/shared/ids.ts";

interface ListPassageSettings {
  readonly grimoireId: GrimoireId;
  readonly passage: Passage;
  readonly grimoires: readonly MoveGrimoire[];
  readonly count: number;
}

interface EssaySettings {
  readonly essay: EssayAddress;
  readonly title: string;
  readonly wordGoal: number | null;
}

interface ZoteroSettings {
  readonly grimoireId: GrimoireId;
  readonly zotero: Pick<
    ZoteroPassage,
    "passage" | "collectionName" | "checkable"
  >;
}

type Settings = ListPassageSettings | EssaySettings | ZoteroSettings;

export type { EssaySettings, ListPassageSettings, Settings, ZoteroSettings };
