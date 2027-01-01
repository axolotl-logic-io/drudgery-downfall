import { and, eq, sql } from "drizzle-orm";
import type { GoalName } from "@/domain/features/goals/goal-name.ts";
import type { GoalStatus, StoredGoalStatus } from "@/domain/features/goals/goal-status.ts";
import { GOAL_ID, type GoalId, type UserId } from "@/domain/shared/ids.ts";
import {
  endPostponement,
  hasRoomForGoal,
  insertGoalWithinLimit,
  postponeBeyondLimit,
  postponeGoal,
} from "@/server/features/goals/goal-limit.ts";
import { fillNewGoal } from "@/server/features/goals/new-goal-parts.ts";
import { saveEndedFights } from "@/server/features/skirmishes/ended-stays.ts";
import { hexSha256 } from "@/server/shared/crypto.ts";
import { lockAccountForWrite } from "@/server/shared/db/account-write-lock.ts";
import type { Transaction } from "@/server/shared/db/client.ts";
import { lockGoals } from "@/server/shared/db/goal-write-lock.ts";
import { goalOpenTo } from "@/server/shared/db/owner-scope.ts";
import { saveChange, type WriteResult } from "@/server/shared/db/save-change.ts";
import { goalStatusChanges } from "@/server/shared/db/tables/goal-status-changes.ts";
import { goals } from "@/server/shared/db/tables/goals.ts";

const UUID_HASH =
  /^(?<first>[\da-f]{8})(?<second>[\da-f]{4}).(?<version>[\da-f]{3}).(?<variant>[\da-f]{3})(?<last>[\da-f]{12}).*$/u;

function submittedGoalId(owner: UserId, submissionId: string): GoalId {
  const hex = hexSha256(`start-goal:${owner}:${submissionId.toLowerCase()}`);
  return GOAL_ID.parse(
    hex.replace(UUID_HASH, "$<first>-$<second>-8$<version>-8$<variant>-$<last>"),
  );
}

interface GoalDetails {
  readonly name: GoalName;
  /** Why the goal matters to the person. */
  readonly motivation: string;
}

type StartResult = { readonly kind: "saved"; readonly id: GoalId } | { readonly kind: "limited" };

function startGoal(
  owner: UserId,
  {
    submissionId,
    habits,
    ...details
  }: GoalDetails & {
    readonly submissionId: string;
    /** The habits that the goal starts with. */
    readonly habits: readonly string[];
  },
): Promise<StartResult> {
  const id = submittedGoalId(owner, submissionId);
  const changed = { accounts: [owner] };
  return saveChange(
    { name: "startGoal", user: owner, changed },
    async (tx): Promise<StartResult> => {
      await lockAccountForWrite(tx, owner, "no key update");
      const nextTaskNumber = habits.length + 1;
      const goal = { ...details, id, userId: owner, nextTaskNumber };
      if (await insertGoalWithinLimit(tx, goal)) {
        await fillNewGoal(tx, id, habits);
        return { kind: "saved", id };
      }
      // An earlier try at the same form can have started it.
      const [started] = await tx.select({ id: goals.id }).from(goals).where(eq(goals.id, id));
      return started === undefined ? { kind: "limited" } : { kind: "saved", id };
    },
  );
}

async function updateLockedGoal(
  tx: Transaction,
  user: UserId,
  id: GoalId,
  change: Partial<GoalDetails & { readonly status: StoredGoalStatus }>,
): Promise<WriteResult> {
  const updated = await tx
    .update(goals)
    .set(change)
    .where(and(eq(goals.id, id), goalOpenTo(user)))
    .returning({ id: goals.id });
  return { kind: updated.length === 0 ? "missing" : "saved" };
}

type StoredChange = "missing" | "same" | "new";

/** Gives a locked goal another stored status, if it had a different one. */
async function storeStatus(
  tx: Transaction,
  user: UserId,
  id: GoalId,
  status: StoredGoalStatus,
): Promise<StoredChange> {
  // The person can lose the goal while they wait for its lock.
  const [goal] = await tx
    .select({ status: goals.status })
    .from(goals)
    .where(and(eq(goals.id, id), goalOpenTo(user)));
  if (goal === undefined) {
    return "missing";
  }
  if (goal.status === status) {
    return "same";
  }
  await tx.insert(goalStatusChanges).values({ goalId: id, status });
  await updateLockedGoal(tx, user, id, { status });
  return "new";
}

/** Changes the status of a goal that the caller has locked. */
async function setGoalStatus(
  tx: Transaction,
  user: UserId,
  id: GoalId,
  status: GoalStatus,
): Promise<WriteResult> {
  const stored = status === "postponed" ? "active" : status;
  const change = await storeStatus(tx, user, id, stored);
  if (change !== "missing" && stored === "active") {
    await (status === "postponed" ? postponeGoal : endPostponement)(tx, user, id);
  }
  if (change === "new" && stored === "active") {
    await postponeBeyondLimit(tx, id, sql`people.user_id <> ${user}`);
  }
  return { kind: change === "missing" ? "missing" : "saved" };
}

/**
 * Completes, deletes, or brings back a goal for everyone who shares it.
 * Postponing one, or going on with it afterwards, changes it only for the
 * person who asks.
 */
function changeGoalStatus(
  user: UserId,
  id: GoalId,
  status: GoalStatus,
): Promise<WriteResult<"missing" | "limited">> {
  const changed = { accounts: [user], goals: [id] };
  return saveChange(
    { name: "changeGoalStatus", user, changed },
    async (tx): Promise<WriteResult<"missing" | "limited">> => {
      const fighters = await lockGoals(tx, user, [id], { strength: "no key update" });
      if (fighters === undefined) {
        return { kind: "missing" };
      }
      if (status === "active" && !(await hasRoomForGoal(tx, user, id))) {
        return { kind: "limited" };
      }
      await saveEndedFights(tx, fighters);
      return await setGoalStatus(tx, user, id, status);
    },
  );
}

/**
 * Saves a goal's name and why, and a new status if the person chose one. Either
 * everything is saved or nothing is. Only `changeGoalStatus` makes a goal
 * active, because that has a limit.
 */
function changeGoalDetails(
  user: UserId,
  id: GoalId,
  {
    status,
    ...details
  }: GoalDetails & { readonly status?: Exclude<GoalStatus, "active"> | undefined },
): Promise<WriteResult> {
  const changed = { accounts: [user], goals: [id] };
  return saveChange(
    { name: "changeGoalDetails", user, changed },
    async (tx): Promise<WriteResult> => {
      const fighters = await lockGoals(
        tx,
        user,
        [id],
        status === undefined ? {} : { strength: "no key update" },
      );
      if (fighters === undefined) {
        return { kind: "missing" };
      }
      const updated = await updateLockedGoal(tx, user, id, details);
      if (status === undefined || updated.kind === "missing") {
        return updated;
      }
      await saveEndedFights(tx, fighters);
      return await setGoalStatus(tx, user, id, status);
    },
  );
}

export type { GoalDetails };
export { changeGoalDetails, changeGoalStatus, startGoal };
