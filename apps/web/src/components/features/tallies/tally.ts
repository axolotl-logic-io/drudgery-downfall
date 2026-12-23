import {
  fromMillionths,
  millionths,
} from "@/components/features/tallies/amount.ts";
import type { TaskId } from "@/domain/features/passages/task.ts";
import type {
  Tally,
  TallyChange,
  TallyDay,
  TallyGrimoire,
} from "@/domain/features/tallies/tally.ts";
import type { LocalDate } from "@/domain/shared/local-date.ts";
import { datesUpTo } from "@/util/shared/local-date.ts";

// A tally as a change leaves it, worked out in the browser before the
// server saves it: the date's new total, and the sum moved by as much.
function changedTally(
  tally: Tally,
  today: LocalDate,
  change: TallyChange,
): Tally {
  let date = today;
  if (change.kind === "set") {
    ({ date } = change);
  }
  const before = millionths(
    tally.days.find((each) => each.date === date)?.total ?? "0",
  );
  let after: bigint;
  if (change.kind === "set") {
    after = millionths(change.total);
  } else {
    after = before + millionths(change.amount);
  }
  const total = fromMillionths(after);
  const moved: bigint = after - before;
  return {
    ...tally,
    days: [...tally.days.filter((each) => each.date !== date), { date, total }],
    sum: fromMillionths(millionths(tally.sum) + moved),
  };
}

// A grimoire's tallies with one tally changed.
function withTallyChange(
  entry: TallyGrimoire,
  id: TaskId,
  change: TallyChange,
): TallyGrimoire {
  return {
    ...entry,
    tallies: entry.tallies.map((tally) => {
      if (tally.id !== id) {
        return tally;
      }
      return changedTally(tally, entry.today, change);
    }),
  };
}

// The tally's total on each of the count dates up to today, oldest first,
// 0 where it has none.
function tallyDays(
  tally: Pick<Tally, "days">,
  today: LocalDate,
  count: number,
): readonly TallyDay[] {
  return datesUpTo(today, count).map((date) => ({
    date,
    total: tally.days.find((each) => each.date === date)?.total ?? "0",
  }));
}

export { tallyDays, withTallyChange };
