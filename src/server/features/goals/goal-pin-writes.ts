import { and, asc, eq, inArray, sql } from "drizzle-orm";
import type { PassageId } from "@/domain/features/passages/passage.ts";
import type { PinEdge } from "@/domain/features/pins/pin-layout.ts";
import type { GoalId, UserId } from "@/domain/shared/ids.ts";
import type { PinResult } from "@/domain/shared/pins.ts";
import type { Transaction } from "@/server/shared/db/client.ts";
import { isActiveFor } from "@/server/shared/db/goal-status-for.ts";
import { lockGoals } from "@/server/shared/db/goal-write-lock.ts";
import { integersById } from "@/server/shared/db/integers-by-id.ts";
import { goalOpenTo, isShownKind } from "@/server/shared/db/owner-scope.ts";
import type { Row } from "@/server/shared/db/read-rows.ts";
import { saveChange } from "@/server/shared/db/save-change.ts";
import { goalPins } from "@/server/shared/db/tables/goal-pins.ts";
import { goals } from "@/server/shared/db/tables/goals.ts";
import { passages } from "@/server/shared/db/tables/passages.ts";
import { withPinChange } from "@/shared/features/pins/pin-layout.ts";

interface GoalPinPlacement {
  readonly goalId: GoalId;
  readonly target?: GoalId | undefined;
  readonly edge?: PinEdge | undefined;
}

const PIN_FIELDS = {
  goalId: goalPins.goalId,
  position: goalPins.position,
  row: goalPins.row,
} as const;
type PinSlot = Row<typeof PIN_FIELDS> & {
  readonly open: boolean;
};

interface PinChange {
  readonly id: GoalId;
  readonly position: number;
  readonly row: number | null;
}

function changedPins(
  all: readonly PinSlot[],
  { goalId, target, edge }: GoalPinPlacement,
): readonly PinChange[] {
  const slots = all.filter(({ open }) => open);
  const pins = slots.map(({ goalId: id, row }) => ({ id, row }));
  const arranged = withPinChange(pins, {
    kind: "move",
    id: goalId,
    target,
    edge,
  });
  if (arranged === pins) {
    return [];
  }

  let firstRow = 0;
  if (edge !== undefined) {
    for (const pin of all) {
      if (!pin.open && pin.row !== null) {
        firstRow = Math.max(firstRow, pin.row + 1);
      }
    }
  }
  return arranged.flatMap(({ id, row }, index) => {
    const slot = slots[index];
    if (slot === undefined) {
      return [];
    }
    const nextRow = row === null ? row : row + firstRow;
    if (slot.goalId === id && slot.row === nextRow) {
      return [];
    }
    return [{ id, position: slot.position, row: nextRow }];
  });
}

function changeGoalPin(
  user: UserId,
  ids: readonly GoalId[],
  write: (tx: Transaction) => Promise<PinResult>,
): Promise<PinResult> {
  return saveChange(
    { name: "changeGoalPin", user, changed: "goal-pins" },
    async (tx): Promise<PinResult> => {
      const locked = await lockGoals(tx, user, ids, {
        active: ids,
        strength: "no key update",
      });
      if (locked === undefined) {
        return { kind: "missing" };
      }
      return await write(tx);
    },
  );
}

function pinGoal(user: UserId, goalId: GoalId, shouldBePinned: boolean): Promise<PinResult> {
  return changeGoalPin(user, [goalId], async (tx) => {
    const open = await tx
      .select({ id: goals.id })
      .from(goals)
      .where(and(eq(goals.id, goalId), goalOpenTo(user)));
    if (open.length === 0) {
      return { kind: "missing" };
    }
    const own = eq(goalPins.userId, user);
    const change = shouldBePinned
      ? tx
          .insert(goalPins)
          .values({
            userId: user,
            goalId,
            position: sql`(
              select coalesce(max(${goalPins.position}), -1) + 1
              from ${goalPins} where ${own}
            )`,
          })
          .onConflictDoNothing()
          .returning({ id: goalPins.goalId })
      : tx
          .delete(goalPins)
          .where(and(own, eq(goalPins.goalId, goalId)))
          .returning({ id: goalPins.goalId });
    const changed = await change;
    return { kind: changed.length === 0 ? "unchanged" : "saved" };
  });
}

function placeGoalPin(user: UserId, placement: GoalPinPlacement): Promise<PinResult> {
  const { goalId, target = goalId } = placement;
  const ids = [goalId, target];
  return changeGoalPin(user, ids, async (tx) => {
    const pins = await tx
      .select({
        ...PIN_FIELDS,
        open: sql<boolean>`${and(isActiveFor(user), goalOpenTo(user))}`,
      })
      .from(goalPins)
      .innerJoin(goals, eq(goals.id, goalPins.goalId))
      .where(eq(goalPins.userId, user))
      .orderBy(asc(goalPins.position));
    if (!ids.every((id) => pins.some((pin) => pin.open && pin.goalId === id))) {
      return { kind: "missing" };
    }
    const changes = changedPins(pins, placement);
    if (changes.length === 0) {
      return { kind: "unchanged" };
    }
    await tx
      .update(goalPins)
      .set({
        position: integersById(
          goalPins.goalId,
          changes.map(({ id, position }) => [id, position]),
        ),
        row: integersById(
          goalPins.goalId,
          changes.map(({ id, row }) => [id, row]),
        ),
      })
      .where(
        and(
          eq(goalPins.userId, user),
          inArray(
            goalPins.goalId,
            changes.map(({ id }) => id),
          ),
        ),
      );
    return { kind: "saved" };
  });
}

function setGoalPinPassages(
  user: UserId,
  goalId: GoalId,
  passageIds: readonly PassageId[],
): Promise<PinResult> {
  const chosen: PassageId[] = [...new Set(passageIds)];
  return changeGoalPin(user, [goalId], async (tx) => {
    const ownPin = and(eq(goalPins.userId, user), eq(goalPins.goalId, goalId));
    const [pin] = await tx
      .select({
        found: tx.$count(
          passages,
          and(eq(passages.goalId, goalId), inArray(passages.id, chosen), isShownKind()),
        ),
      })
      .from(goalPins)
      .innerJoin(goals, eq(goals.id, goalPins.goalId))
      .where(and(ownPin, goalOpenTo(user)));
    if (pin?.found !== chosen.length) {
      return { kind: "missing" };
    }
    const changed = await tx
      .update(goalPins)
      .set({ shownPassageIds: chosen })
      .where(
        and(ownPin, sql`${goalPins.shownPassageIds} is distinct from ${sql.param(chosen)}::uuid[]`),
      )
      .returning({ id: goalPins.goalId });
    return { kind: changed.length === 0 ? "unchanged" : "saved" };
  });
}

export { pinGoal, placeGoalPin, setGoalPinPassages };
