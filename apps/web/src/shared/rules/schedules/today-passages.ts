// The passages scheduled today, as Home shows them.
import type { TodayPassage } from "@/domain/features/schedules/passage-schedule.ts";
import type { LocalDate } from "@/domain/features/streaks/streaks.ts";
import { isOnWeekday } from "@/shared/rules/schedules/schedule-hours.ts";

// A passage's schedule, with the weekdays it is on.
type DaySchedule = Omit<TodayPassage, "hours" | "tasks"> &
  TodayPassage["hours"][number] & { readonly days: readonly number[] };

type TodayTask = TodayPassage["tasks"][number] & { readonly listId: string };

// The passages scheduled today, ordered by their earliest start, each with
// its stretches of time today in start order and, for a task passage, its
// tasks.
function todayPassages(
  schedules: readonly DaySchedule[],
  {
    today,
    todayTasks,
  }: { readonly today: LocalDate; readonly todayTasks: readonly TodayTask[] },
): TodayPassage[] {
  const weekday = new Date(`${today}T00:00:00.000Z`).getUTCDay();
  // The schedules come in start order, so each passage's first one is its
  // earliest, and the passages follow their earliest start.
  const byPassage = Map.groupBy(
    schedules.filter((schedule) => isOnWeekday(schedule, weekday)),
    ({ listId }) => listId,
  );
  const tasksByPassage = Map.groupBy(todayTasks, ({ listId }) => listId);
  return [...byPassage].flatMap(([listId, stretches]) => {
    const [first] = stretches;
    if (first === undefined) {
      return [];
    }
    const { questId, name, type, grimoire, color } = first;
    return [
      {
        questId,
        listId,
        name,
        type,
        grimoire,
        color,
        hours: stretches.map(({ id, startMinute, endMinute }) => ({
          id,
          startMinute,
          endMinute,
        })),
        tasks: (tasksByPassage.get(listId) ?? []).map(
          ({ id, text, checkedOff }) => ({ id, text, checkedOff }),
        ),
      },
    ];
  });
}

export { todayPassages };
