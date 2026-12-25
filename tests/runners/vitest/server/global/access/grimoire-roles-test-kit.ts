import {
  addInvitee,
  addMember,
} from "#tests/shared/stored-members-test-kit.ts";
import { testData } from "#tests/shared/test-database/data-test-kit.ts";
import { daysFromNow } from "#tests/shared/test-database/days-from-now-test-kit.ts";
import {
  readTasksNow,
  startingPassages,
} from "#tests/shared/test-database/page-reads-test-kit.ts";
import { testUser } from "#tests/shared/test-database/user-test-kit.ts";
import type { User } from "@/domain/features/accounts/user.ts";
import type { Grimoire } from "@/domain/features/grimoires/grimoire.ts";
import type { Passage } from "@/domain/features/passages/passage.ts";
import { removeFromGrimoire } from "@/server/features/grimoires/membership-writes.ts";
import { writePassageContents } from "@/server/features/passages/task-writes.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { events } from "@/server/shared/db/tables/events.ts";
import { tallyDays } from "@/server/shared/db/tables/tallies.ts";
import { localDate } from "@/util/shared/local-date.ts";

const ROLES = [
  "owner",
  "member",
  "pending invitee",
  "removed member",
  "stranger",
] as const;
type Role = (typeof ROLES)[number];

async function grimoireWithEveryRole(): Promise<{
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
    })) !== "member"
  ) {
    throw new Error("The member was not removed");
  }
  await getDb().insert(events).values({
    userId: member.id,
    event: "checking-off",
    grimoireId: grimoire.id,
    source: "1",
  });
  await getDb()
    .insert(tallyDays)
    .values({
      grimoireId: grimoire.id,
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
    grimoire,
    otherGrimoire,
    tasksPassage,
    ideas,
    first,
    second,
    version: written.version,
  };
}

type GrimoireRoles = Awaited<ReturnType<typeof grimoireWithEveryRole>>;

export { type GrimoireRoles, grimoireWithEveryRole, ROLES, type Role };
