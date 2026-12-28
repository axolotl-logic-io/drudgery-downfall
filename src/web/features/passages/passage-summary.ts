import type { PassageId } from "@/domain/features/passages/passage.ts";
import type { Translate } from "@/i18n/translate.ts";
import type { PassageSummary } from "@/shared/features/passages/passage-summary.ts";
import { shownTasks } from "@/web/features/passages/passage-filters.ts";
import { splitReferences } from "@/web/features/zotero/reference-view.ts";
import { itemWords } from "@/web/shared/features/passages/item-words.ts";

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
        count: shownTasks(passage, content.contents).length,
      });
    default:
      return content satisfies never;
  }
}

export type { PinChanger };
export { passageSize };
