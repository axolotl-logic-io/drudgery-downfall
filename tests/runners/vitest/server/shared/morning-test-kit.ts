// The owner's Morning grimoire with a recurring task, Stretch, and the two
// places that check a task off now: its passage and Home. The streak, health
// and shared task kits add their own history to it.
import { eq } from "drizzle-orm";
import { testData } from "#tests/shared/test-database/data-test-kit.ts";
import { startingPassages } from "#tests/shared/test-database/page-reads-test-kit.ts";
import { testUser } from "#tests/shared/test-database/user-test-kit.ts";
import type { User } from "@/domain/features/accounts/user.ts";
import type { Grimoire } from "@/domain/features/grimoires/grimoire.ts";
import type { PassageId } from "@/domain/features/passages/passage.ts";
import type { Task } from "@/domain/features/passages/task.ts";
import type { Cadence } from "@/domain/features/streaks/streaks.ts";
import { writePassageContents } from "@/server/features/passages/task-writes.ts";
import { markTaskPeriod } from "@/server/features/streaks/streak-writes.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { tasks } from "@/server/shared/db/tables/passages.ts";
import { localDate } from "@/util/shared/local-date.ts";
import { taskIdentity } from "./stored-check-off-test-kit.ts";

// The instant that the fixed-instant tests read at: noon UTC on Tuesday 10
// March 2026.
const NOW = new Date("2026-03-10T12:00:00Z");

interface Morning {
  readonly owner: User;
  readonly grimoire: Grimoire;
  readonly passageId: PassageId;
  readonly stretch: Task;
}

// Stretch is daily unless given another cadence, and has the first task number.
async function morning(cadence: Cadence = "daily"): Promise<Morning> {
  const owner = await testUser();
  const data = testData(owner);
  const grimoire = await data.grimoire("Morning");
  const { tasks: passage } = await startingPassages(owner.id, grimoire.id);
  const stretch = await data.task(grimoire, "Stretch", cadence);
  return { owner, grimoire, passageId: passage.id, stretch };
}

// The grimoire's tasks, in the owner's time zone, as though added at the
// moment, and repeating since then unless given another.
async function addedAt(
  grimoire: Grimoire,
  moment: Date,
  recurringSince = moment,
): Promise<void> {
  await getDb()
    .update(tasks)
    .set({ createdAt: moment, recurringSince })
    .where(eq(tasks.grimoireId, grimoire.id));
}

// Checks the task off or unchecks it, Stretch unless given another.
function fromPassage(
  user: User,
  { grimoire, passageId, stretch }: Morning,
  isCheckedOff: boolean,
  task: Task = stretch,
): ReturnType<typeof writePassageContents> {
  return writePassageContents(user.id, grimoire.id, passageId, {
    kind: "check",
    id: task.id,
    checkedOff: isCheckedOff,
  });
}

interface HomeMark {
  readonly task?: Task;
  readonly now?: Date;
  readonly date?: string;
}

// The same, for the day of now unless given another date.
function fromHome(
  user: User,
  { grimoire, stretch }: Morning,
  isCheckedOff: boolean,
  {
    task = stretch,
    now = new Date(),
    date = localDate(now, "UTC"),
  }: HomeMark = {},
): ReturnType<typeof markTaskPeriod> {
  const { number } = taskIdentity(task);
  return markTaskPeriod(
    user.id,
    grimoire.id,
    { number, date, done: isCheckedOff },
    now,
  );
}

export type { Morning };
export { addedAt, fromHome, fromPassage, morning, NOW };
