import { and, eq, inArray, type SQL, sql } from "drizzle-orm";
import type { PassageId, PassageNameConflict } from "@/domain/features/passages/passage.ts";
import type { GoalId, UserId } from "@/domain/shared/ids.ts";
import { nameConflict } from "@/server/features/passages/passage-names.ts";
import { saveEndedFights } from "@/server/features/skirmishes/ended-stays.ts";
import type { Transaction } from "@/server/shared/db/client.ts";
import { lockGoals, lockPassage } from "@/server/shared/db/goal-write-lock.ts";
import { goalOpenTo, goalOwnedBy, passageOpenTo } from "@/server/shared/db/owner-scope.ts";
import { goals } from "@/server/shared/db/tables/goals.ts";
import { passages } from "@/server/shared/db/tables/passages.ts";

interface PartMove {
  readonly goalId: GoalId;
  readonly passageId: PassageId;
  readonly destination: GoalId;
}

type MovedPart = { readonly kind: "saved" | "missing" | "unchanged" } | PassageNameConflict;

/** The place after everything else in a goal. */
function lastPlace(goalId: GoalId): SQL<number> {
  return sql<number>`(
    select coalesce(max(position) + 1, 0) from passages where goal_id = ${goalId}::uuid
  )`;
}

/**
 * Whether every goal is in the scope. It must run after the goals' locks: a
 * person can be removed from a goal while they wait for them.
 */
async function areGoalsIn(
  tx: Transaction,
  ids: readonly GoalId[],
  scope: SQL | undefined,
): Promise<boolean> {
  const found = await tx
    .select({ id: goals.id })
    .from(goals)
    .where(and(inArray(goals.id, [...ids]), scope));
  return found.length === ids.length;
}

/**
 * Moves an essay or a Zotero List to another active goal, at the end and not
 * pinned. Everything in it goes along, and so does what it earned.
 */
async function movePart(
  tx: Transaction,
  user: UserId,
  kind: "essay" | "zotero-collection",
  { goalId, passageId, destination }: PartMove,
): Promise<MovedPart> {
  if (destination === goalId) {
    return { kind: "unchanged" };
  }
  const fighters = await lockGoals(tx, user, [goalId, destination], { active: [destination] });
  if (fighters === undefined) {
    return { kind: "missing" };
  }
  // A Zotero List's marks go to its owner's Zotero, so it stays in the owner's goals.
  const scope = kind === "zotero-collection" ? goalOwnedBy(user) : goalOpenTo(user);
  if (!(await areGoalsIn(tx, [goalId, destination], scope))) {
    return { kind: "missing" };
  }
  const part = await lockPassage(tx, user, { goalId, passageId });
  if (part?.type !== kind) {
    return { kind: "missing" };
  }
  const held = tx
    .select({ name: passages.name })
    .from(passages)
    .where(and(eq(passages.id, passageId), passageOpenTo(user)));
  const { rows } = await tx.execute<Omit<PassageNameConflict, "kind">>(
    sql`${nameConflict(tx, destination, sql`(${held})`)}`,
  );
  const [taken] = rows;
  if (taken !== undefined) {
    return { kind: "name-taken", ...taken };
  }
  await saveEndedFights(tx, fighters);
  await tx
    .update(passages)
    .set({
      goalId: destination,
      position: lastPlace(destination),
      pinnedPosition: null,
      pinnedRow: null,
    })
    .where(and(eq(passages.id, passageId), eq(passages.goalId, goalId), passageOpenTo(user)));
  // An essay's events have its ID first in their source.
  await tx.execute(sql`
    update events set goal_id = ${destination}::uuid
    where goal_id = ${goalId}::uuid
      and event in ('adding', 'writing')
      and split_part(source, ':', 1) = ${passageId}::text
  `);
  return { kind: "saved" };
}

export type { MovedPart, PartMove };
export { areGoalsIn, lastPlace, movePart };
