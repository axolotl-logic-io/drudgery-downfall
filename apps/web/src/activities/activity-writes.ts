import { and, eq, inArray, sql } from "drizzle-orm";
import { activeTaskPassage } from "@/activities/activity-links.ts";
import { inTransaction } from "@/db/client.ts";
import { expireReads } from "@/db/read-cache.ts";
import {
  activities,
  activityPassages,
  activityTasks,
} from "@/db/tables/activities.ts";
import { quests } from "@/db/tables/grimoires.ts";
import { passages, spells } from "@/db/tables/passages.ts";
import { users } from "@/db/tables/users.ts";
import { withAppErrors } from "@/errors/to-app-error.ts";
import type { UserId } from "@/ids.ts";
import { activityColor } from "@/shared/contracts/activities.ts";

async function saveActivity(
  user: UserId,
  input: {
    readonly id?: string;
    readonly name: string;
    readonly start: string;
    readonly end: string;
    readonly days: number[];
    readonly passageIds: string[];
    readonly taskIds: string[];
  },
): Promise<boolean> {
  const saved = await withAppErrors("saveActivity", () =>
    inTransaction(async (tx) => {
      // Serialize edits and color assignment per account.
      const [owner] = await tx
        .select({ id: users.id })
        .from(users)
        .where(eq(users.id, user))
        .for("update");
      if (owner === undefined) {
        return false;
      }
      const [passageRows, taskRows] = await Promise.all([
        tx
          .select({ id: passages.id })
          .from(passages)
          .innerJoin(quests, eq(quests.id, passages.questId))
          .where(
            and(
              inArray(passages.id, input.passageIds),
              activeTaskPassage(user),
            ),
          ),
        tx
          .select({ id: spells.id })
          .from(spells)
          .innerJoin(passages, eq(passages.id, spells.listId))
          .innerJoin(quests, eq(quests.id, passages.questId))
          .where(
            and(inArray(spells.id, input.taskIds), activeTaskPassage(user)),
          ),
      ]);
      if (
        passageRows.length !== input.passageIds.length ||
        taskRows.length !== input.taskIds.length
      ) {
        return false;
      }

      const values = {
        name: input.name,
        start: input.start,
        end: input.end,
        days: input.days,
      };
      let { id } = input;
      if (id === undefined) {
        const [countRow] = await tx
          .select({ count: sql<number>`count(*)::int` })
          .from(activities)
          .where(eq(activities.userId, user));
        const [made] = await tx
          .insert(activities)
          .values({
            ...values,
            userId: user,
            color: activityColor(countRow?.count ?? 0),
          })
          .returning({ id: activities.id });
        id = made?.id;
        if (id === undefined) {
          return false;
        }
      } else {
        const [edited] = await tx
          .update(activities)
          .set(values)
          .where(and(eq(activities.id, id), eq(activities.userId, user)))
          .returning({ id: activities.id });
        if (edited === undefined) {
          return false;
        }
        await tx
          .delete(activityPassages)
          .where(eq(activityPassages.activityId, id));
        await tx.delete(activityTasks).where(eq(activityTasks.activityId, id));
      }

      const activityId = id;
      if (passageRows.length > 0) {
        await tx
          .insert(activityPassages)
          .values(
            passageRows.map(({ id: passageId }) => ({ activityId, passageId })),
          );
      }
      if (taskRows.length > 0) {
        await tx
          .insert(activityTasks)
          .values(taskRows.map(({ id: taskId }) => ({ activityId, taskId })));
      }
      return true;
    }),
  );
  if (saved) {
    expireReads({ accounts: [user] });
  }
  return saved;
}

export { saveActivity };
