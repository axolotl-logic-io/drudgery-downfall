// The parts of what Home reads, for a test to check what a write saved as its
// user sees it.
import type { HomePin } from "@/domain/features/home/home-pins.ts";
import type { InboxTask } from "@/domain/features/inbox/inbox-task.ts";
import type { StreakGrimoire } from "@/domain/features/streaks/streak-grimoire.ts";
import type { StreakTaskPassages } from "@/domain/features/streaks/streak-task-passages.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import { inboxTasks } from "@/rules/features/inbox/inbox.ts";
import { readHome } from "@/server/features/home/home-reads.ts";

async function readHomePins(user: UserId): Promise<readonly HomePin[]> {
  return (await readHome(user)).pins;
}

// The streaks at an instant, now unless given.
async function readStreakGrimoires(
  user: UserId,
  at?: Date,
): Promise<readonly StreakGrimoire[]> {
  return (await readHome(user, at)).streaks;
}

// The user's unfinished recurring tasks, each snoozed or not, at an instant, now
// unless given.
async function readInbox(
  user: UserId,
  at?: Date,
): Promise<readonly InboxTask[]> {
  const { streaks, snoozes } = await readHome(user, at);
  return inboxTasks(streaks, snoozes);
}

async function readStreakTaskPassages(
  user: UserId,
): Promise<StreakTaskPassages> {
  return (await readHome(user)).taskPassages;
}

export { readHomePins, readInbox, readStreakGrimoires, readStreakTaskPassages };
