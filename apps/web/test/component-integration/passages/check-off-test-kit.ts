// A task that an owner shares with a member, and its check-off now from each
// place that can: its passage and Home.
import { and, eq } from "drizzle-orm";
import type { User } from "@/domain/features/accounts/user.ts";
import type { Grimoire } from "@/domain/features/grimoires/grimoire.ts";
import type { PassageId } from "@/domain/features/passages/passage.ts";
import type { Task } from "@/domain/features/passages/task.ts";
import type { Cadence } from "@/domain/features/streaks/streaks.ts";
import type { LocalDate } from "@/domain/shared/local-date.ts";
import { saveTimeZone } from "@/server/db/features/accounts/users-writes.ts";
import { writePassageContents } from "@/server/db/features/passages/task-writes.ts";
import { markTaskPeriod } from "@/server/db/features/streaks/streak-writes.ts";
import { getDb } from "@/server/db/shared/client.ts";
import { events, sharedHealing } from "@/server/db/tables/events.ts";
import { localDate } from "@/util/shared/local-date.ts";
import { addMember } from "../../support/grimoires/grimoire-members-test-kit.ts";
import { taskIdentity } from "../../support/test-database/check-off-test-kit.ts";
import {
  noonZone,
  testDatabaseTime,
} from "../../support/test-database/clock-test-kit.ts";
import { testData } from "../../support/test-database/data-test-kit.ts";
import { readPassages } from "../../support/test-database/page-reads-test-kit.ts";
import { testUser } from "../../support/test-database/user-test-kit.ts";

interface SharedTask {
  readonly owner: User;
  readonly member: User;
  readonly quest: Grimoire;
  readonly listId: PassageId;
  readonly task: Task;
  // The date for the owner, for whom it is about noon.
  readonly today: LocalDate;
}

// The task "Stretch", daily unless given another cadence, in a quest the
// owner shares with one member.
async function sharedTask(cadence: Cadence = "daily"): Promise<SharedTask> {
  const [owner, member] = await Promise.all([testUser(), testUser()]);
  const now = await testDatabaseTime();
  await saveTimeZone(owner.id, noonZone(now));
  const quest = await testData(owner).quest("Morning");
  await addMember(owner, quest.id, member);
  const [list] = await readPassages(owner.id, quest.id);
  if (list === undefined) {
    throw new Error("The starting lists were not saved");
  }
  const task = await testData(owner).task(quest, "Stretch", cadence);
  const today = localDate(now, noonZone(now));
  return { owner, member, quest, listId: list.id, task, today };
}

// Changes the shared task's passage as the quest's member.
function changeAsMember(
  { member, quest, listId }: SharedTask,
  body: Parameters<typeof writePassageContents>[3],
): ReturnType<typeof writePassageContents> {
  return writePassageContents(member.id, quest.id, listId, body);
}

function fromPassage(
  user: User,
  { quest, listId, task }: SharedTask,
  isCheckedOff: boolean,
): ReturnType<typeof writePassageContents> {
  return writePassageContents(user.id, quest.id, listId, {
    kind: "check",
    id: task.id,
    checkedOff: isCheckedOff,
  });
}

function fromHome(
  user: User,
  { quest, task, today }: SharedTask,
  isCheckedOff: boolean,
): ReturnType<typeof markTaskPeriod> {
  return markTaskPeriod(user.id, quest.id, {
    number: taskIdentity(task).number,
    date: today,
    done: isCheckedOff,
  });
}

// The people who checked the quest's tasks off, each with those who share
// the healing.
async function checkOffsIn(
  quest: Grimoire,
): Promise<{ readonly by: string; readonly healed: string | null }[]> {
  return await getDb()
    .select({ by: events.userId, healed: sharedHealing.userId })
    .from(events)
    .leftJoin(sharedHealing, eq(sharedHealing.eventId, events.id))
    .where(and(eq(events.questId, quest.id), eq(events.event, "checking-off")));
}

export type { SharedTask };
export { changeAsMember, checkOffsIn, fromHome, fromPassage, sharedTask };
