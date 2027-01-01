import type { Translate } from "@/i18n/translate.ts";
import type { PassageSummary } from "@/shared/features/passages/passage-summary.ts";
import { itemWords } from "@/web/features/passages/item-words.ts";
import { shownTasks } from "@/web/features/passages/passage-filters.ts";

function passageSize(t: Translate, { passage, content }: PassageSummary): string {
  switch (content.kind) {
    case "essay":
      return t("essay.words", { count: content.essay.words });
    case "list":
      return t(`${itemWords(passage.type)}.passageSize`, {
        count: shownTasks(passage, content.contents).length,
      });
    default:
      return content satisfies never;
  }
}

export { passageSize };
