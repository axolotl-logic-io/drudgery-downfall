import { isPast } from "@/lists/dates.ts";
import type { ListItem } from "@/lists/list-item-store.ts";
import type { List } from "@/lists/list-store.ts";
import type { LocalDate } from "@/streaks/streaks.ts";

// Whether an item's text holds the search, ignoring case.
function holds({ text }: ListItem, search: string): boolean {
  return text.toLocaleLowerCase().includes(search.toLocaleLowerCase());
}

// Pinned passages show open tasks, prophecies from the current grimoire day
// onward, and all spells in other passage types.
function shownItems(
  list: List,
  contents: readonly ListItem[],
  today: LocalDate | undefined,
): ListItem[] {
  if (list.type === "date" && today !== undefined) {
    return contents.filter(({ day }) => day === null || !isPast(day, today));
  }
  if (list.type !== "task") {
    return [...contents];
  }
  return contents.filter(({ checkedOff }) => !checkedOff);
}

export { holds, shownItems };
