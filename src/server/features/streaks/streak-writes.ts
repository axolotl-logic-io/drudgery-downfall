import type { PassageId } from "@/domain/features/passages/passage.ts";
import type { MarkChange } from "@/domain/features/streaks/streaks.ts";
import type { GoalId, UserId } from "@/domain/shared/ids.ts";
import { checkOff } from "@/server/features/passages/check-off-writes.ts";
import type { Transaction } from "@/server/shared/db/client.ts";
import { lockTask } from "@/server/shared/db/goal-write-lock.ts";
import { saveChange } from "@/server/shared/db/save-change.ts";
import { EARLIEST_DAY } from "@/shared/constants/time.ts";

type MarkResult =
  | { readonly kind: "inactive" | "missing" | "out-of-range" }
  | {
      readonly kind: "saved";
      readonly change?: {
        readonly passageId: PassageId;
        readonly version: number;
      };
    };

interface Marker {
  /** Everyone whose activity the change affects. */
  readonly accounts: UserId[];
  readonly user: UserId;
  readonly goalId: GoalId;
  readonly now?: Date | undefined;
}

async function markWithin(
  tx: Transaction,
  { accounts, user, goalId, now }: Marker,
  { number, date, done }: MarkChange,
): Promise<MarkResult> {
  const locked = await lockTask(tx, user, { goalId, number }, now);
  if (locked === undefined || !locked.task.recurring) {
    return { kind: "missing" };
  }
  if (locked.status !== "active") {
    return { kind: "inactive" };
  }
  const { task, today } = locked;
  if (date > today || date < EARLIEST_DAY) {
    return { kind: "out-of-range" };
  }
  const saved = await checkOff(tx, user, locked, {
    checkedOff: done,
    pastDay: date === today ? undefined : date,
    now,
  });
  if (saved === "missing") {
    return { kind: "missing" };
  }
  if (saved === "unchanged") {
    return { kind: "saved" };
  }
  accounts.push(...(saved.affected ?? []));
  return { kind: "saved", change: { passageId: task.passageId, version: saved.version } };
}

/** Adds a time to today or an earlier day of a habit, or takes that day's latest away. */
function markHabitDay(
  user: UserId,
  goalId: GoalId,
  change: MarkChange,
  now?: Date,
): Promise<MarkResult> {
  const accounts = [user];
  const changed = { accounts, goals: [goalId] };
  return saveChange({ name: "markHabitDay", user, changed }, (tx) =>
    markWithin(tx, { accounts, user, goalId, now }, change),
  );
}

export { markHabitDay };
