import { getTranslations } from "next-intl/server";
import type { GoalEntry } from "@/domain/features/goals/goal-entry.ts";
import type { GoalListEntry } from "@/domain/features/goals/goal-list.ts";
import type { PendingGoal } from "@/domain/features/goals/membership.ts";
import type { Passage } from "@/domain/features/passages/passage.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import type { Translate } from "@/i18n/translate.ts";
import { isResting } from "@/rules/features/goals/resting.ts";
import { readGoalIndex } from "@/server/features/goals/goal-index-reads.ts";
import { searchGoals } from "@/server/features/goals/goal-search-reads.ts";
import { systemNow } from "@/shared/clock.ts";
import { TASK_LINE_MAX } from "@/shared/constants/passages.ts";
import { DAYS_PER_WEEK, MS_PER_DAY } from "@/shared/constants/time.ts";
import type { GoalsBrowsing, GoalsProps } from "@/shared/features/goals/goals-view.ts";
import { localDate } from "@/shared/local-date.ts";

/** What a goal's card shows until someone chooses. */
const SHOWN_AT_FIRST: ReadonlySet<Passage["type"]> = new Set(["habit", "task"]);

const RELATIVE = new Intl.RelativeTimeFormat("en", { numeric: "auto" });

function datesAgo(moment: Date, now: Date, timeZone: string): number {
  const apart = Date.parse(localDate(now, timeZone)) - Date.parse(localDate(moment, timeZone));
  return Math.max(0, apart / MS_PER_DAY);
}

function goalListEntry(t: Translate, entry: GoalEntry, now: Date, timeZone: string): GoalListEntry {
  const { goal, lastActive } = entry;
  const days = datesAgo(lastActive, now, timeZone);
  let activity = RELATIVE.format(-days, "day");
  if (days === 0) {
    activity = t("goalsPage.today");
  } else if (days === DAYS_PER_WEEK) {
    activity = t("goalsPage.lastWeek");
  }
  return {
    ...entry,
    activity,
    resting: isResting({ status: goal.status, lastActive }, now),
  };
}

async function readGoalsBrowse(user: UserId): Promise<{
  readonly browsing: GoalsBrowsing;
  readonly pending: readonly PendingGoal[];
}> {
  const { entries, pinned, pending, timeZone } = await readGoalIndex(user);
  const t = await getTranslations();
  const now = systemNow();
  return {
    browsing: {
      entries: entries.map((entry) => goalListEntry(t, entry, now, timeZone)),
      pins: pinned.map(({ pin }) => pin),
      folios: pinned.map(({ pin, folio: { passages, tallies } }) => ({
        id: pin.id,
        passages,
        defaultPassages: passages.flatMap(({ passage }) =>
          SHOWN_AT_FIRST.has(passage.type) ? [passage.id] : [],
        ),
        tallies,
      })),
    },
    pending,
  };
}

async function readGoalsPage(
  user: UserId,
  query: string,
): Promise<
  Omit<GoalsProps, "query"> & {
    readonly pending: readonly PendingGoal[];
  }
> {
  if (query === "") {
    return { ...(await readGoalsBrowse(user)), found: undefined };
  }
  if (query.length > 2 * TASK_LINE_MAX) {
    const { pending } = await readGoalIndex(user);
    const found = { goals: [], passages: [] };
    return { pending, browsing: undefined, found };
  }
  const { pending, ...found } = await searchGoals(user, query);
  return { pending, browsing: undefined, found };
}

export { readGoalsPage };
