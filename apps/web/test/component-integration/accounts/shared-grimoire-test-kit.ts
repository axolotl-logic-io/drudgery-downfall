// One shared quest, tried by each of the five roles a user can have toward
// it, for the server tests of use_case_grimoire_member_access.

import type { User } from "@/domain/accounts/user.ts";
import type { Grimoire } from "@/domain/grimoires/grimoire.ts";
import { removeFromGrimoire } from "@/server/db/features/grimoires/membership-writes.ts";
import { readPassages } from "@/server/db/features/passages/passage-reads.ts";
import { readTasksNow } from "@/server/db/features/passages/task-reads.ts";
import { writePassageContents } from "@/server/db/features/passages/task-writes.ts";
import { getDb } from "@/server/db/shared/client.ts";
import { events } from "@/server/db/tables/events.ts";
import { tallyDays } from "@/server/db/tables/tallies.ts";
import { localDate } from "@/shared/rules/streaks/streaks.ts";
import {
  addInvitee,
  addMember,
} from "../../support/grimoires/grimoire-members-test-kit.ts";
import { testDatabaseTime } from "../../support/test-database/clock-test-kit.ts";
import { testData } from "../../support/test-database/data-test-kit.ts";
import { testUser } from "../../support/test-database/user-test-kit.ts";

// The five ways a user can stand toward a quest.
const ROLES = [
  "owner",
  "member",
  "pending invitee",
  "removed member",
  "stranger",
] as const;
type Role = (typeof ROLES)[number];

// The owner's quest shared with a member, with a pending invitee and a
// removed member, and a stranger beside it: two tasks in its Tasks list,
// the change version of the second, a task the removed member added to
// Ideas before their removal, and the member's
// check-off of the first task.
async function sharedGrimoire(): Promise<{
  readonly users: Readonly<Record<Role, User>>;
  readonly quest: Grimoire;
  readonly otherGrimoire: Grimoire;
  readonly tasksPassage: Awaited<ReturnType<typeof readPassages>>[number];
  readonly ideas: Awaited<ReturnType<typeof readPassages>>[number];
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
  const [quest, otherGrimoire] = await Promise.all([
    data.quest("Kiln log"),
    data.quest("Glaze notes"),
  ]);
  await Promise.all([
    addMember(owner, quest.id, member),
    addMember(owner, quest.id, removed),
    addInvitee(owner, quest.id, pending),
  ]);
  const [tasksPassage, ideas] = await readPassages(owner.id, quest.id);
  if (tasksPassage === undefined || ideas === undefined) {
    throw new Error("The starting lists were not saved");
  }
  await writePassageContents(owner.id, quest.id, tasksPassage.id, {
    kind: "add",
    text: "Wedge clay",
  });
  const written = await writePassageContents(
    owner.id,
    quest.id,
    tasksPassage.id,
    {
      kind: "add",
      text: "Throw bowls",
    },
  );
  const [first, second] = await readTasksNow(
    owner.id,
    quest.id,
    tasksPassage.id,
  );
  if (
    written.result !== "saved" ||
    first === undefined ||
    second === undefined
  ) {
    throw new Error("The tasks were not saved");
  }
  const kept = await writePassageContents(removed.id, quest.id, ideas.id, {
    kind: "add",
    text: "Bisque first",
  });
  if (kept.result !== "saved") {
    throw new Error("The member's task was not saved");
  }
  if (
    (await removeFromGrimoire(owner.id, {
      questId: quest.id,
      person: removed.id,
    })) !== "removed"
  ) {
    throw new Error("The member was not removed");
  }
  // The test writes the member's check-off itself, so the tasks stay as
  // they are for the tests that change them.
  await getDb().insert(events).values({
    userId: member.id,
    event: "checking-off",
    questId: quest.id,
    source: "1",
  });
  // A day's total, written directly, so the lists stay as they are.
  await getDb()
    .insert(tallyDays)
    .values({
      questId: quest.id,
      listItemId: first.id,
      localDate: localDate(await testDatabaseTime(-1), "UTC"),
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
    quest,
    otherGrimoire,
    tasksPassage,
    ideas,
    first,
    second,
    version: written.version,
  };
}

type SharedGrimoire = Awaited<ReturnType<typeof sharedGrimoire>>;

export { ROLES, type Role, type SharedGrimoire, sharedGrimoire };
