import { sql } from "drizzle-orm";
import type { EssayAddress } from "@/domain/features/essays/essay-address.ts";
import type {
  EssaySettings,
  PassageId,
  PassageNameConflict,
} from "@/domain/features/passages/passage.ts";
import type { GoalId, UserId } from "@/domain/shared/ids.ts";
import { essayScope } from "@/server/features/essays/essay-scope.ts";
import {
  areGoalsIn,
  lastPlace,
  type MovedPart,
  movePart,
} from "@/server/features/passages/part-moves.ts";
import { type NameConflict, nameConflict } from "@/server/features/passages/passage-names.ts";
import type { Transaction } from "@/server/shared/db/client.ts";
import { lockGoals } from "@/server/shared/db/goal-write-lock.ts";
import { goalOpenTo } from "@/server/shared/db/owner-scope.ts";
import { saveChange } from "@/server/shared/db/save-change.ts";
import { events } from "@/server/shared/db/tables/events.ts";
import { passages } from "@/server/shared/db/tables/passages.ts";
import { FIRST_DAYS } from "@/shared/constants/schedules.ts";

type SavedEssay =
  | { readonly kind: "saved"; readonly id: PassageId }
  | { readonly kind: "missing" }
  | PassageNameConflict;

async function takenName(
  tx: Transaction,
  goalId: GoalId,
  name: string,
  except?: PassageId,
): Promise<PassageNameConflict | undefined> {
  const { rows } = await tx.execute<NameConflict & Record<string, unknown>>(
    sql`${nameConflict(tx, goalId, name, except)}`,
  );
  const [taken] = rows;
  return taken && { kind: "name-taken", ...taken };
}

function addEssay(
  user: UserId,
  goalId: GoalId,
  { name, wordGoal = null, days = FIRST_DAYS.essay }: EssaySettings,
): Promise<SavedEssay> {
  const changed = { accounts: [user], goals: [goalId] };
  return saveChange({ name: "addEssay", user, changed }, async (tx): Promise<SavedEssay> => {
    if ((await lockGoals(tx, user, [goalId])) === undefined) {
      return { kind: "missing" };
    }
    if (!(await areGoalsIn(tx, [goalId], goalOpenTo(user)))) {
      return { kind: "missing" };
    }
    const taken = await takenName(tx, goalId, name);
    if (taken !== undefined) {
      return taken;
    }
    const [essay] = await tx
      .insert(passages)
      .values({
        goalId,
        name,
        type: "essay",
        essayWordGoal: wordGoal,
        days: [...days],
        position: lastPlace(goalId),
      })
      .returning({ id: passages.id });
    if (essay === undefined) {
      throw new Error("Inserting an essay returned no row");
    }
    await tx.insert(events).values({ userId: user, event: "adding", goalId, source: essay.id });
    return { kind: "saved", id: essay.id };
  });
}

function changeEssay(
  user: UserId,
  address: EssayAddress,
  { name, wordGoal, days }: EssaySettings,
): Promise<SavedEssay> {
  const { goalId, essayId } = address;
  const changed = { accounts: [user], goals: [goalId] };
  return saveChange({ name: "changeEssay", user, changed }, async (tx): Promise<SavedEssay> => {
    if ((await lockGoals(tx, user, [goalId])) === undefined) {
      return { kind: "missing" };
    }
    const taken = await takenName(tx, goalId, name, essayId);
    if (taken !== undefined) {
      return taken;
    }
    const [essay] = await tx
      .update(passages)
      .set({
        name,
        ...(wordGoal !== undefined && { essayWordGoal: wordGoal }),
        ...(days !== undefined && { days: [...days] }),
      })
      .where(essayScope(user, address))
      .returning({ id: passages.id });
    return essay === undefined ? { kind: "missing" } : { kind: "saved", id: essay.id };
  });
}

function moveEssay(
  user: UserId,
  { goalId, essayId }: EssayAddress,
  destination: GoalId,
): Promise<MovedPart> {
  const changed = { accounts: [user], goals: [goalId, destination] };
  return saveChange({ name: "moveEssay", user, changed }, (tx) =>
    movePart(tx, user, "essay", { goalId, passageId: essayId, destination }),
  );
}

export { addEssay, changeEssay, moveEssay };
