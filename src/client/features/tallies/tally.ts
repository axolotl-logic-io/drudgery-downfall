import {
  fromMillionths,
  millionths,
} from "@/client/features/tallies/amount.ts";
import type { TaskId } from "@/domain/features/passages/task.ts";
import type {
  Tally,
  TallyChange,
  TallyDay,
  TallyGrimoire,
} from "@/domain/features/tallies/tally.ts";
import type { LocalDate } from "@/domain/shared/local-date.ts";
import { datesUpTo } from "@/shared/local-date.ts";

function changedTally(
  tally: Tally,
  today: LocalDate,
  change: TallyChange,
): Tally {
  const date = change.kind === "increment" ? today : change.date;
  const before = millionths(
    tally.days.find((each) => each.date === date)?.total ?? "0",
  );
  let after: bigint;
  if (change.kind === "set") {
    after = millionths(change.total);
  } else if (change.kind === "increment") {
    after = before + millionths(change.amount);
  } else {
    after = before - millionths(change.amount);
  }
  const total = fromMillionths(after);
  const moved: bigint = after - before;
  return {
    ...tally,
    days: [...tally.days.filter((each) => each.date !== date), { date, total }],
    sum: fromMillionths(millionths(tally.sum) + moved),
  };
}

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
