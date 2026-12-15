import { isPast } from "@/passages/dates.ts";
import type { Passage } from "@/passages/passage-store.ts";
import type { Spell } from "@/passages/spell-store.ts";
import type { LocalDate } from "@/streaks/streaks.ts";

// Whether an item's text holds the search, ignoring case.
function holds({ text }: Spell, search: string): boolean {
  return text.toLocaleLowerCase().includes(search.toLocaleLowerCase());
}

// Pinned passages show open tasks, prophecies from the current grimoire day
// onward, and all spells in other passage kinds.
function shownItems(
  list: Passage,
  contents: readonly Spell[],
  today: LocalDate | undefined,
): Spell[] {
  if (list.type === "date" && today !== undefined) {
    return contents.filter(({ day }) => day === null || !isPast(day, today));
  }
  if (list.type !== "task") {
    return [...contents];
  }
  return contents.filter(({ checkedOff }) => !checkedOff);
}

export { holds, shownItems };
