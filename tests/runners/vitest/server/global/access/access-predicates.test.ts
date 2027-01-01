import { and, eq, type SQL } from "drizzle-orm";
import type { PgTable } from "drizzle-orm/pg-core";
import { describe, expect, test } from "vitest";
import { readTasksNow } from "#tests/shared/test-database/page-reads-test-kit.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import { getDb } from "@/server/shared/db/client.ts";
import {
  checkOffInGoalOpenTo,
  eventOwnedBy,
  goalInvitationOpenTo,
  goalInvitationTo,
  goalMemberOpenTo,
  goalOpenTo,
  goalOwnedBy,
  goalPendingFor,
  passageChangeOpenTo,
  passageOpenTo,
  tallyDayOpenTo,
  taskOpenTo,
} from "@/server/shared/db/owner-scope.ts";
import { events } from "@/server/shared/db/tables/events.ts";
import { goalInvitations, goalMembers } from "@/server/shared/db/tables/goal-members.ts";
import { goals } from "@/server/shared/db/tables/goals.ts";
import { passageChanges } from "@/server/shared/db/tables/passage-changes.ts";
import { passages, tasks } from "@/server/shared/db/tables/passages.ts";
import { tallyDays } from "@/server/shared/db/tables/tallies.ts";
import { type GoalRoles, goalWithEveryRole, ROLES, type Role } from "./goal-roles-test-kit.ts";

type Probe = (user: UserId) => Promise<boolean>;

function predicateProbes({
  goal,
  otherGoal,
  tasksPassage,
  first,
  users,
}: GoalRoles): Readonly<Record<string, Probe>> {
  function opens(
    table: PgTable,
    rows: SQL | undefined,
    predicate: (user: UserId) => SQL | undefined,
  ): Probe {
    return async (user: UserId): Promise<boolean> =>
      (await getDb().$count(table, and(rows, predicate(user)))) > 0;
  }
  const thisGoal = eq(goals.id, goal.id);
  return {
    goalOwnedBy: opens(goals, thisGoal, goalOwnedBy),
    goalOpenTo: opens(goals, thisGoal, goalOpenTo),
    "goalOpenTo, the owner's other goal": opens(goals, eq(goals.id, otherGoal.id), goalOpenTo),
    goalPendingFor: opens(goals, thisGoal, goalPendingFor),
    passageOpenTo: opens(passages, eq(passages.goalId, goal.id), passageOpenTo),
    taskOpenTo: opens(tasks, eq(tasks.goalId, goal.id), taskOpenTo),
    passageChangeOpenTo: opens(
      passageChanges,
      eq(passageChanges.passageId, tasksPassage.id),
      passageChangeOpenTo,
    ),
    goalMemberOpenTo: opens(goalMembers, eq(goalMembers.goalId, goal.id), goalMemberOpenTo),
    goalInvitationOpenTo: opens(
      goalInvitations,
      eq(goalInvitations.goalId, goal.id),
      goalInvitationOpenTo,
    ),
    goalInvitationTo: opens(goalInvitations, eq(goalInvitations.goalId, goal.id), goalInvitationTo),
    checkOffInGoalOpenTo: opens(events, eq(events.goalId, goal.id), checkOffInGoalOpenTo),
    tallyDayOpenTo: opens(tallyDays, eq(tallyDays.goalId, goal.id), tallyDayOpenTo),
    eventOwnedBy: opens(
      events,
      and(
        eq(events.goalId, goal.id),
        eq(events.userId, users.owner.id),
        eq(events.source, first.id),
      ),
      eventOwnedBy,
    ),
  };
}

const OPEN_TO_OWNER_AND_MEMBER: readonly Role[] = ["owner", "member"];
const EXPECTED_REACH: Readonly<Record<string, readonly Role[]>> = {
  goalOwnedBy: ["owner"],
  goalOpenTo: OPEN_TO_OWNER_AND_MEMBER,
  "goalOpenTo, the owner's other goal": ["owner"],
  goalPendingFor: ["pending invitee"],
  passageOpenTo: OPEN_TO_OWNER_AND_MEMBER,
  taskOpenTo: OPEN_TO_OWNER_AND_MEMBER,
  passageChangeOpenTo: OPEN_TO_OWNER_AND_MEMBER,
  goalMemberOpenTo: OPEN_TO_OWNER_AND_MEMBER,
  goalInvitationOpenTo: OPEN_TO_OWNER_AND_MEMBER,
  goalInvitationTo: ["pending invitee"],
  checkOffInGoalOpenTo: OPEN_TO_OWNER_AND_MEMBER,
  tallyDayOpenTo: OPEN_TO_OWNER_AND_MEMBER,
  eventOwnedBy: ["owner"],
};

describe("the access predicates", () => {
  test("each open a shared goal's rows to the roles it names, and to no other", async () => {
    const shared = await goalWithEveryRole();
    const probes = predicateProbes(shared);
    const reach = Object.fromEntries(
      await Promise.all(
        Object.entries(probes).map(async ([name, probe]): Promise<readonly [string, Role[]]> => {
          const opened = await Promise.all(
            ROLES.map(async (role) => ({
              role,
              open: await probe(shared.users[role].id),
            })),
          );
          return [name, opened.filter(({ open }) => open).map(({ role }) => role)];
        }),
      ),
    );

    expect(reach).toStrictEqual(EXPECTED_REACH);
    await expect(
      readTasksNow(shared.users.owner.id, shared.goal.id, shared.habits.id),
    ).resolves.toMatchObject([{ text: "Bisque first" }]);
  });
});
