import type { Route } from "next";
import type { FolioList } from "@/components/folio-list.ts";
import { readEssaySummary } from "@/essays/essay-store.ts";
import type { QuestId, UserId } from "@/ids.ts";
import { readListItemsNow } from "@/lists/list-item-store.ts";
import type { List } from "@/lists/list-store.ts";
import { readZoteroReferences } from "@/zotero/zotero-list-store.ts";

async function folioList(
  user: UserId,
  questId: QuestId,
  list: List,
): Promise<FolioList> {
  const href: Route = `/quests/${questId}?section=${list.id}`;
  if (list.type === "essay") {
    return {
      list,
      href,
      contents: [],
      essay: await readEssaySummary(user, questId, list.id),
    };
  }
  if (list.type === "zotero-collection") {
    const zotero = await readZoteroReferences(user, questId, list.id);
    return { list, href, contents: [], zotero };
  }
  return {
    list,
    href,
    contents: await readListItemsNow(user, questId, list.id),
  };
}

export { folioList };
