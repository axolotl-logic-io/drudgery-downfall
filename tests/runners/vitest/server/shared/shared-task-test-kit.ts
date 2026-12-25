// A task that an owner shares with a member, and the member's changes to it.

import { and, eq } from "drizzle-orm";
import { requireTestCondition } from "#tests/shared/condition-test-kit.ts";
import { addMember } from "#tests/shared/stored-members-test-kit.ts";
import { testUser } from "#tests/shared/test-database/user-test-kit.ts";
import type { User } from "@/domain/features/accounts/user.ts";
import type { Grimoire } from "@/domain/features/grimoires/grimoire.ts";
import { writePassageContents } from "@/server/features/passages/task-writes.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { events, sharedHealing } from "@/server/shared/db/tables/events.ts";
import { fromPassage, type Morning, morning } from "./morning-test-kit.ts";

interface SharedTask extends Morning {
  readonly member: User;
}

// The Morning grimoire, which the owner shares with one member.
async function sharedTask(): Promise<SharedTask> {
  const found = await morning();
  const member = await testUser();
  await addMember(found.owner, found.grimoire.id, member);
  return { ...found, member };
}

// Changes the shared task's passage as the grimoire's member.
function changeAsMember(
  { member, grimoire, passageId }: SharedTask,
  body: Parameters<typeof writePassageContents>[3],
): ReturnType<typeof writePassageContents> {
  return writePassageContents(member.id, grimoire.id, passageId, body);
}

// Checks the shared task off or unchecks it as its member, and answers the
// version that Undo takes.
async function checkedByMember(
  shared: SharedTask,
  isCheckedOff: boolean,
): Promise<number> {
  const written = await fromPassage(shared.member, shared, isCheckedOff);
  requireTestCondition("version" in written, "The check-off was not saved");
  return written.version;
}

// The people who checked the grimoire's tasks off, each with those who share
// the healing.
async function checkOffsIn(
  grimoire: Grimoire,
): Promise<{ readonly by: string; readonly healed: string | null }[]> {
  return await getDb()
    .select({ by: events.userId, healed: sharedHealing.userId })
    .from(events)
    .leftJoin(sharedHealing, eq(sharedHealing.eventId, events.id))
    .where(
      and(eq(events.grimoireId, grimoire.id), eq(events.event, "checking-off")),
    );
}

export type { SharedTask };
export { changeAsMember, checkedByMember, checkOffsIn, sharedTask };
