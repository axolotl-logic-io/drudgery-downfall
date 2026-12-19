import type { Passage } from "@/shared/contracts/passages/passage.ts";
import type { Spell } from "@/shared/contracts/passages/spell.ts";
import { byStartTime } from "@/shared/domain/activities/activity-hours.ts";
import { isPast } from "@/shared/domain/passages/dates.ts";
import type { LocalDate } from "@/shared/domain/streaks/streaks.ts";

// Whether an item's text holds the search, ignoring case.
function holds({ text }: Spell, search: string): boolean {
  return text.toLocaleLowerCase().includes(search.toLocaleLowerCase());
}

// A Schedule passage's activities in the order of their day. A spell
// without a plan comes last.
function byActivityStart(contents: readonly Spell[]): Spell[] {
  const planned = contents.flatMap((item) => {
    if (item.activity === undefined) {
      return [];
    }
    return [{ item, ...item.activity }];
  });
  return [
    ...byStartTime(planned).map(({ item }) => item),
    ...contents.filter(({ activity }) => activity === undefined),
  ];
}

// Pinned passages show open tasks, prophecies from the current grimoire day
// onward, activities in the order of their day, and all spells in other
// passage kinds.
function shownItems(
  list: Passage,
  contents: readonly Spell[],
  today: LocalDate | undefined,
): Spell[] {
  if (list.type === "date" && today !== undefined) {
    return contents.filter(({ day }) => day === null || !isPast(day, today));
  }
  if (list.type === "schedule") {
    return byActivityStart(contents);
  }
  if (list.type !== "task") {
    return [...contents];
  }
  return contents.filter(({ checkedOff }) => !checkedOff);
}

export { byActivityStart, holds, shownItems };
