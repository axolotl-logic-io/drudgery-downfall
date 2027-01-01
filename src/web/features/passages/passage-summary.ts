import type { PassageId } from "@/domain/features/passages/passage.ts";
import type { Translate } from "@/i18n/translate.ts";
import type { PassageSummary } from "@/shared/features/passages/passage-summary.ts";
import { itemWords } from "@/web/features/passages/item-words.ts";
import { shownTasks } from "@/web/features/passages/passage-filters.ts";
import { splitReferences } from "@/web/features/zotero/reference-view.ts";

type PinChanger = (passage: PassageId, pinned: boolean) => void;

function passageSize(t: Translate, { passage, content }: PassageSummary): string {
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

/** Says how much a collection holds, checked off or not. */
function passageTotal(t: Translate, summary: PassageSummary): string {
  const { passage, content } = summary;
  if (content.kind !== "list") {
    return passageSize(t, summary);
  }
  const { contents } = content;
  if (passage.type !== "task") {
    return t(`${itemWords(passage.type)}.taskCount`, { count: contents.length });
  }
  const open = shownTasks(passage, contents).length;
  return t("goalOverview.sizes.openAndDone", { open, done: contents.length - open });
}

export type { PinChanger };
export { passageSize, passageTotal };
