import type { HomePin } from "@/domain/features/home/home-pins.ts";
import type { InboxTask } from "@/domain/features/inbox/inbox-task.ts";
import type { TaskYear } from "@/domain/features/streaks/consistency.ts";
import type { StreakGrimoire } from "@/domain/features/streaks/streak-grimoire.ts";
import type { StreakTaskPassages } from "@/domain/features/streaks/streak-task-passages.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import { inboxTasks } from "@/rules/features/inbox/inbox.ts";
import { readHome } from "@/server/features/home/home-reads.ts";

async function readHomePins(user: UserId): Promise<readonly HomePin[]> {
  return (await readHome(user)).pins;
}

async function readStreakGrimoires(
  user: UserId,
  at?: Date,
): Promise<readonly StreakGrimoire[]> {
  return (await readHome(user, at)).streaks;
}

async function readTaskYears(
  user: UserId,
  at?: Date,
): Promise<readonly TaskYear[]> {
  return (await readHome(user, at)).taskYears;
}

async function readInbox(
  user: UserId,
  at?: Date,
): Promise<readonly InboxTask[]> {
  return inboxTasks(await readHome(user, at));
}

async function readStreakTaskPassages(
  user: UserId,
): Promise<StreakTaskPassages> {
  return (await readHome(user)).taskPassages;
}

export {
  readHomePins,
  readInbox,
  readStreakGrimoires,
  readStreakTaskPassages,
  readTaskYears,
};
