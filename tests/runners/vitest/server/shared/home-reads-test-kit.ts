import { habitGoals } from "#tests/shared/habit-goals-test-kit.ts";
import type { ItemRecord } from "@/domain/features/home/home-items.ts";
import type { HomePin } from "@/domain/features/home/home-pins.ts";
import type { InboxItem } from "@/domain/features/inbox/inbox-item.ts";
import type { HabitGoal } from "@/domain/features/streaks/habit-goal.ts";
import type { StreakTaskPassages } from "@/domain/features/streaks/streak-task-passages.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import { inboxItems } from "@/rules/features/inbox/inbox.ts";
import { readHome } from "@/server/features/home/home-reads.ts";

async function readHomePins(user: UserId): Promise<readonly HomePin[]> {
  return (await readHome(user)).pins;
}

async function readHabitGoals(user: UserId, at?: Date): Promise<readonly HabitGoal[]> {
  return habitGoals(await readHome(user, at));
}

async function readItemRecords(user: UserId, at?: Date): Promise<readonly ItemRecord[]> {
  return (await readHome(user, at)).records;
}

async function readInbox(user: UserId, at?: Date): Promise<readonly InboxItem[]> {
  return inboxItems(await readHome(user, at));
}

/** What the Inbox calls an item. */
function inboxName(item: InboxItem): string {
  if (item.kind === "habit") {
    return item.habit.text;
  }
  return item.kind === "task" ? item.task.text : (item.passage.name ?? "");
}

async function readStreakTaskPassages(user: UserId): Promise<StreakTaskPassages> {
  return (await readHome(user)).taskPassages;
}

export {
  inboxName,
  readHabitGoals,
  readHomePins,
  readInbox,
  readItemRecords,
  readStreakTaskPassages,
};
