import type { Route } from "next";
import {
  shownCount,
  shownTasks,
} from "@/client/features/passages/passage-filters.ts";
import { splitReferences } from "@/client/features/zotero/reference-view.ts";
import { itemWords } from "@/client/shared/features/passages/item-words.ts";
import type { Passage, PassageId } from "@/domain/features/passages/passage.ts";
import type { Task } from "@/domain/features/passages/task.ts";
import type { ZoteroReferenceSummary } from "@/domain/features/zotero/zotero-passage.ts";
import type { Translate } from "@/i18n/translate.ts";
import type { outlineSummary } from "@/shared/features/essays/outline.ts";

type PassageContent =
  | { readonly kind: "list"; readonly contents: readonly Task[] }
  | {
      readonly kind: "essay";
      readonly essay: ReturnType<typeof outlineSummary>;
    }
  | {
      readonly kind: "zotero";
      readonly references: readonly ZoteroReferenceSummary[];
    };

interface PassageSummary {
  readonly passage: Passage;
  readonly href: Route;
  readonly content: PassageContent;
}

type PinChanger = (passage: PassageId, pinned: boolean) => void;

function passageSize(
  t: Translate,
  { passage, content }: PassageSummary,
): string {
  switch (content.kind) {
    case "essay":
      return t("essay.words", { count: content.essay.words });
    case "zotero":
      return t("zotero.list.count", {
        count: splitReferences(content.references).open.length,
      });
    case "list":
      return t(`${itemWords(passage.type)}.passageSize`, {
        count: shownCount(passage, shownTasks(passage, content.contents)),
      });
    default:
      return content satisfies never;
  }
}

export type { PassageContent, PassageSummary, PinChanger };
export { passageSize };
