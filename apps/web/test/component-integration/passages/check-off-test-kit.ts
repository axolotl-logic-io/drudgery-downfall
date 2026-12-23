// A task that an owner shares with a member, and its check-off now from each
// place that can: its passage and Home.

import { and, eq } from "drizzle-orm";
import type { User } from "@/domain/features/accounts/user.ts";
import type { Grimoire } from "@/domain/features/grimoires/grimoire.ts";
import type { PassageId } from "@/domain/features/passages/passage.ts";
import type { Task } from "@/domain/features/passages/task.ts";
import type { Cadence } from "@/domain/features/streaks/streaks.ts";
import type { LocalDate } from "@/domain/shared/local-date.ts";
import { saveTimeZone } from "@/server/features/accounts/user-writes.ts";
import { writePassageContents } from "@/server/features/passages/task-writes.ts";
import { markTaskPeriod } from "@/server/features/streaks/streak-writes.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { events, sharedHealing } from "@/server/shared/db/tables/events.ts";
import { localDate } from "@/util/shared/local-date.ts";
import { sharedGrimoire } from "../../support/grimoires/grimoire-members-test-kit.ts";
import { requireTestCondition } from "../../support/test-condition.ts";
import { taskIdentity } from "../../support/test-database/check-off-test-kit.ts";
import {
  noonZone,
  testDatabaseTime,
} from "../../support/test-database/clock-test-kit.ts";
import { testData } from "../../support/test-database/data-test-kit.ts";
import { startingPassages } from "../../support/test-database/page-reads-test-kit.ts";

interface SharedTask {
  readonly owner: User;
  readonly member: User;
  readonly grimoire: Grimoire;
  readonly passageId: PassageId;
  readonly task: Task;
  // The date for the owner, for whom it is about noon.
  readonly today: LocalDate;
}

// The task "Stretch", daily unless given another cadence, in a grimoire the
// owner shares with one member.
async function sharedTask(cadence: Cadence = "daily"): Promise<SharedTask> {
  const { owner, member, grimoire } = await sharedGrimoire("Morning");
  const now = await testDatabaseTime();
  await saveTimeZone(owner.id, noonZone(now));
  const { tasks } = await startingPassages(owner.id, grimoire.id);
  const task = await testData(owner).task(grimoire, "Stretch", cadence);
  const today = localDate(now, noonZone(now));
  return { owner, member, grimoire, passageId: tasks.id, task, today };
}

// Changes the shared task's passage as the grimoire's member.
function changeAsMember(
  { member, grimoire, passageId }: SharedTask,
  body: Parameters<typeof writePassageContents>[3],
): ReturnType<typeof writePassageContents> {
  return writePassageContents(member.id, grimoire.id, passageId, body);
}

function fromPassage(
  user: User,
  { grimoire, passageId, task }: SharedTask,
  isCheckedOff: boolean,
): ReturnType<typeof writePassageContents> {
  return writePassageContents(user.id, grimoire.id, passageId, {
    kind: "check",
    id: task.id,
    checkedOff: isCheckedOff,
  });
}

function fromHome(
  user: User,
  { grimoire, task, today }: SharedTask,
  isCheckedOff: boolean,
): ReturnType<typeof markTaskPeriod> {
  return markTaskPeriod(user.id, grimoire.id, {
    number: taskIdentity(task).number,
    date: today,
    done: isCheckedOff,
  });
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
export {
  changeAsMember,
  checkedByMember,
  checkOffsIn,
  fromHome,
  fromPassage,
  sharedTask,
};
