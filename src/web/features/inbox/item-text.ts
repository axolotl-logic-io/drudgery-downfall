import type { InboxItem } from "@/domain/features/inbox/inbox-item.ts";
import type { Translate } from "@/i18n/translate.ts";
import { passageName } from "@/web/features/passages/item-words.ts";

/** What an item is called. */
function itemText(t: Translate, item: InboxItem): string {
  if (item.kind === "habit") {
    return item.habit.text;
  }
  return item.kind === "task" ? item.task.text : passageName(t, item.passage);
}

export { itemText };
