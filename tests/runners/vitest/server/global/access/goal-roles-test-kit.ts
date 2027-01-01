import { addInvitee, addMember } from "#tests/shared/stored-members-test-kit.ts";
import { testData } from "#tests/shared/test-database/data-test-kit.ts";
import { daysFromNow } from "#tests/shared/test-database/days-from-now-test-kit.ts";
import { readTasksNow, startingPassages } from "#tests/shared/test-database/page-reads-test-kit.ts";
import { testUser } from "#tests/shared/test-database/user-test-kit.ts";
import type { User } from "@/domain/features/accounts/user.ts";
import type { Goal } from "@/domain/features/goals/goal.ts";
import type { Passage } from "@/domain/features/passages/passage.ts";
import { removeFromGoal } from "@/server/features/goals/membership-writes.ts";
import { writePassageContents } from "@/server/features/passages/task-writes.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { events } from "@/server/shared/db/tables/events.ts";
import { tallyDays } from "@/server/shared/db/tables/tallies.ts";
import { localDate } from "@/shared/local-date.ts";

const ROLES = ["owner", "member", "pending invitee", "removed member", "stranger"] as const;
type Role = (typeof ROLES)[number];

async function goalWithEveryRole(): Promise<{
  readonly users: Readonly<Record<Role, User>>;
  readonly goal: Goal;
  readonly otherGoal: Goal;
  readonly tasksPassage: Passage;
  readonly habits: Passage;
  readonly first: Awaited<ReturnType<typeof readTasksNow>>[number];
  readonly second: Awaited<ReturnType<typeof readTasksNow>>[number];
  readonly version: number;
}> {
  const [owner, member, pending, removed, stranger] = await Promise.all(
    ROLES.map(() => testUser()),
  );
  if (
    owner === undefined ||
    member === undefined ||
    pending === undefined ||
    removed === undefined ||
    stranger === undefined
  ) {
    throw new Error("The users were not made");
  }
  const data = testData(owner);
  const [goal, otherGoal] = await Promise.all([data.goal("Kiln log"), data.goal("Glaze notes")]);
  await Promise.all([
    addMember(owner, goal.id, member),
    addMember(owner, goal.id, removed),
    addInvitee(owner, goal.id, pending),
  ]);
  const { tasks: tasksPassage, habits } = await startingPassages(owner.id, goal.id);
  await writePassageContents(owner.id, goal.id, tasksPassage.id, {
    kind: "add",
    text: "Wedge clay",
  });
  const written = await writePassageContents(owner.id, goal.id, tasksPassage.id, {
    kind: "add",
    text: "Throw bowls",
  });
  const [first, second] = await readTasksNow(owner.id, goal.id, tasksPassage.id);
  if (written.kind !== "saved" || first === undefined || second === undefined) {
    throw new Error("The tasks were not saved");
  }
  const kept = await writePassageContents(removed.id, goal.id, habits.id, {
    kind: "add",
    text: "Bisque first",
  });
  if (kept.kind !== "saved") {
    throw new Error("The member's task was not saved");
  }
  const removal = await removeFromGoal(owner.id, {
    goalId: goal.id,
    person: removed.id,
  });
  if (removal.kind !== "saved") {
    throw new Error("The member was not removed");
  }
  await getDb().insert(events).values({
    userId: member.id,
    event: "checking-off",
    goalId: goal.id,
    source: "1",
  });
  await getDb()
    .insert(tallyDays)
    .values({
      goalId: goal.id,
      taskId: first.id,
      localDate: localDate(daysFromNow(-1), "UTC"),
      total: "3",
    });
  return {
    users: {
      owner,
      member,
      "pending invitee": pending,
      "removed member": removed,
      stranger,
    },
    goal,
    otherGoal,
    tasksPassage,
    habits,
    first,
    second,
    version: written.version,
  };
}

type GoalRoles = Awaited<ReturnType<typeof goalWithEveryRole>>;

export { type GoalRoles, goalWithEveryRole, ROLES, type Role };
