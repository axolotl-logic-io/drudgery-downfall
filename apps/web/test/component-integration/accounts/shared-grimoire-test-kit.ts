// One shared grimoire, tried by each of the five roles a user can have toward
// it, for the server tests of who can read and change it.

import type { User } from "@/domain/features/accounts/user.ts";
import type { Grimoire } from "@/domain/features/grimoires/grimoire.ts";
import type { Passage } from "@/domain/features/passages/passage.ts";
import { removeFromGrimoire } from "@/server/features/grimoires/membership-writes.ts";
import { writePassageContents } from "@/server/features/passages/task-writes.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { events } from "@/server/shared/db/tables/events.ts";
import { tallyDays } from "@/server/shared/db/tables/tallies.ts";
import { localDate } from "@/util/shared/local-date.ts";
import {
  addInvitee,
  addMember,
} from "../../support/grimoires/grimoire-members-test-kit.ts";
import { testDatabaseTime } from "../../support/test-database/clock-test-kit.ts";
import { testData } from "../../support/test-database/data-test-kit.ts";
import {
  readTasksNow,
  startingPassages,
} from "../../support/test-database/page-reads-test-kit.ts";
import { testUser } from "../../support/test-database/user-test-kit.ts";

// The five ways a user can stand toward a grimoire.
const ROLES = [
  "owner",
  "member",
  "pending invitee",
  "removed member",
  "stranger",
] as const;
type Role = (typeof ROLES)[number];

// The owner's grimoire shared with a member, with a pending invitee and a
// removed member, and a stranger beside it: two tasks in its Tasks passage, the
// change version of the second, a task the removed member added to Ideas before
// their removal, and the member's check-off of the first task.
async function sharedGrimoire(): Promise<{
  readonly users: Readonly<Record<Role, User>>;
  readonly grimoire: Grimoire;
  readonly otherGrimoire: Grimoire;
  readonly tasksPassage: Passage;
  readonly ideas: Passage;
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
  const [grimoire, otherGrimoire] = await Promise.all([
    data.grimoire("Kiln log"),
    data.grimoire("Glaze notes"),
  ]);
  await Promise.all([
    addMember(owner, grimoire.id, member),
    addMember(owner, grimoire.id, removed),
    addInvitee(owner, grimoire.id, pending),
  ]);
  const { tasks: tasksPassage, ideas } = await startingPassages(
    owner.id,
    grimoire.id,
  );
  await writePassageContents(owner.id, grimoire.id, tasksPassage.id, {
    kind: "add",
    text: "Wedge clay",
  });
  const written = await writePassageContents(
    owner.id,
    grimoire.id,
    tasksPassage.id,
    {
      kind: "add",
      text: "Throw bowls",
    },
  );
  const [first, second] = await readTasksNow(
    owner.id,
    grimoire.id,
    tasksPassage.id,
  );
  if (written.kind !== "saved" || first === undefined || second === undefined) {
    throw new Error("The tasks were not saved");
  }
  const kept = await writePassageContents(removed.id, grimoire.id, ideas.id, {
    kind: "add",
    text: "Bisque first",
  });
  if (kept.kind !== "saved") {
    throw new Error("The member's task was not saved");
  }
  if (
    (await removeFromGrimoire(owner.id, {
      grimoireId: grimoire.id,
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
    grimoireId: grimoire.id,
    source: "1",
  });
  // A day's total, written directly, so the passages stay as they are.
  await getDb()
    .insert(tallyDays)
    .values({
      grimoireId: grimoire.id,
      taskId: first.id,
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
    grimoire,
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
