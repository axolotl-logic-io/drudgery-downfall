import { describe, expect, test } from "vitest";
import { inboxName, readInbox } from "#tests/runners/vitest/server/shared/home-reads-test-kit.ts";
import { lockGoal } from "#tests/runners/vitest/server/shared/lock-test-kit.ts";
import {
  addedAt,
  type Morning,
  NOW,
} from "#tests/runners/vitest/server/shared/morning-test-kit.ts";
import { doesWriteExpireRead } from "#tests/runners/vitest/server/shared/read-cache-test-kit.ts";
import { signIn } from "#tests/runners/vitest/server/shared/session-test-kit.ts";
import {
  habitGoalOf,
  morningTasks,
  STREAKS_ADDED,
  TOKYO,
  TOKYO_MIDNIGHT,
} from "#tests/runners/vitest/server/shared/streak-test-kit.ts";
import { sentRequest } from "#tests/shared/sent-request.ts";
import { t } from "#tests/shared/site-text.ts";
import { addMember } from "#tests/shared/stored-members-test-kit.ts";
import { testData, testEssay } from "#tests/shared/test-database/data-test-kit.ts";
import { testUser } from "#tests/shared/test-database/user-test-kit.ts";
import { changeSnoozesAction } from "@/actions/features/inbox/snooze-actions.ts";
import type { User } from "@/domain/features/accounts/user.ts";
import type { SnoozeChange } from "@/domain/features/inbox/inbox-item.ts";
import { awakeItems } from "@/rules/features/inbox/inbox.ts";
import { saveTimeZone } from "@/server/features/accounts/user-writes.ts";
import { changeGoalStatus } from "@/server/features/goals/goal-writes.ts";
import { readActivityNow } from "@/server/features/health/health-reads.ts";
import { changeSnoozes } from "@/server/features/inbox/snooze-writes.ts";
import { writePassageContents } from "@/server/features/passages/task-writes.ts";
import { inTransaction } from "@/server/shared/db/client.ts";
import { EVERY_DAY } from "@/shared/constants/schedules.ts";

const STRETCH = "Stretch";
const WATER = "Water the plants";
const BEFORE_MIDNIGHT = new Date(TOKYO_MIDNIGHT.getTime() - 1);

function snoozeOf(
  { goal, stretch }: Pick<Morning, "goal" | "stretch">,
  isSnoozed = true,
): SnoozeChange {
  return { kind: "snooze", goalId: goal.id, id: stretch.id, snoozed: isSnoozed };
}

async function listed(user: User, at?: Date): Promise<readonly string[]> {
  return awakeItems(await readInbox(user.id, at)).map(inboxName);
}

describe("snoozing a task", () => {
  test("hides it until midnight in its goal and leaves its history alone", async () => {
    const morning = await morningTasks("weekly");
    const { owner, goal } = morning;
    await saveTimeZone(owner.id, TOKYO);
    await addedAt(goal, STREAKS_ADDED);
    const history = await habitGoalOf(owner, goal, NOW);

    await expect(listed(owner, NOW)).resolves.toStrictEqual([STRETCH, WATER]);
    await expect(changeSnoozes(owner.id, snoozeOf(morning), NOW)).resolves.toStrictEqual({
      kind: "saved",
    });

    await expect(listed(owner, BEFORE_MIDNIGHT)).resolves.toStrictEqual([WATER]);
    await expect(habitGoalOf(owner, goal, NOW)).resolves.toStrictEqual(history);
    await expect(listed(owner, TOKYO_MIDNIGHT)).resolves.toStrictEqual([STRETCH, WATER]);

    await changeSnoozes(owner.id, snoozeOf(morning), TOKYO_MIDNIGHT);

    await expect(listed(owner, TOKYO_MIDNIGHT)).resolves.toStrictEqual([WATER]);
  });

  test("doesn't wait for a change to its goal", async () => {
    const morning = await morningTasks();
    const { owner, goal } = morning;

    await inTransaction(async (tx) => {
      await lockGoal(tx, goal.id);

      await expect(changeSnoozes(owner.id, snoozeOf(morning))).resolves.toStrictEqual({
        kind: "saved",
      });
    });
  });

  test("hides it only from whoever snoozed it", async () => {
    const morning = await morningTasks();
    const { owner, goal } = morning;
    const member = await testUser();
    await addMember(owner, goal.id, member);
    await changeSnoozes(owner.id, snoozeOf(morning));
    await changeSnoozes(member.id, { kind: "unsnooze-all" });

    await expect(listed(owner)).resolves.toStrictEqual([WATER]);
    await expect(listed(member)).resolves.toStrictEqual([STRETCH, WATER]);

    await changeSnoozes(member.id, snoozeOf(morning));
    await changeSnoozes(owner.id, { kind: "unsnooze-all" });

    await expect(listed(owner)).resolves.toStrictEqual([STRETCH, WATER]);
    await expect(listed(member)).resolves.toStrictEqual([WATER]);
  });

  test("ending one snooze or all of them brings it back, and each change reaches Home at once", async () => {
    const morning = await morningTasks();
    const { owner } = morning;
    await signIn(owner);
    const saved = { kind: "saved" };

    await expect(
      doesWriteExpireRead(
        () => readInbox(owner.id),
        () => changeSnoozesAction(snoozeOf(morning)),
      ),
    ).resolves.toBe(true);
    await expect(listed(owner)).resolves.toStrictEqual([WATER]);
    await expect(changeSnoozesAction(snoozeOf(morning, false))).resolves.toStrictEqual(saved);
    await expect(listed(owner)).resolves.toStrictEqual([STRETCH, WATER]);

    await changeSnoozesAction(snoozeOf(morning));

    await expect(changeSnoozesAction({ kind: "unsnooze-all" })).resolves.toStrictEqual(saved);
    await expect(listed(owner)).resolves.toStrictEqual([STRETCH, WATER]);
    await expect(
      doesWriteExpireRead(
        () => readActivityNow(owner.id),
        () => changeSnoozesAction(snoozeOf(morning)),
      ),
    ).resolves.toBe(false);
  });

  test("hides a task that doesn't repeat until midnight in its goal", async () => {
    const { owner, goal, water } = await morningTasks();
    await saveTimeZone(owner.id, TOKYO);
    await addedAt(goal, STREAKS_ADDED);
    await changeSnoozes(owner.id, snoozeOf({ goal, stretch: water }), NOW);

    await expect(listed(owner, BEFORE_MIDNIGHT)).resolves.toStrictEqual([STRETCH]);
    await expect(listed(owner, TOKYO_MIDNIGHT)).resolves.toStrictEqual([STRETCH, WATER]);
  });

  test("refuses a task of a goal that isn't Active, and a request it can't read", async () => {
    const morning = await morningTasks();
    const { owner, goal } = morning;
    await signIn(owner);
    await changeGoalStatus(owner.id, goal.id, "deleted");

    await expect(changeSnoozesAction(snoozeOf(morning))).resolves.toStrictEqual({
      kind: "problem",
      text: t("inbox.unavailable"),
    });
    await expect(
      changeSnoozesAction(sentRequest({ kind: "snooze", goalId: goal.id, snoozed: true })),
    ).resolves.toStrictEqual({ kind: "problem", text: t("inbox.failed") });
    await expect(
      changeSnoozesAction(sentRequest({ ...snoozeOf(morning), id: "Stretch" })),
    ).resolves.toStrictEqual({ kind: "problem", text: t("inbox.failed") });
  });
});

describe("snoozing an essay", () => {
  test("hides it from whoever snoozed it until midnight in its goal", async () => {
    const { owner, goal, stretch } = await morningTasks();
    const member = await testUser();
    await addMember(owner, goal.id, member);
    const { essayId } = await testEssay(owner.id, goal.id, "Rivers", EVERY_DAY);
    await saveTimeZone(owner.id, TOKYO);
    await addedAt(goal, STREAKS_ADDED);
    await changeSnoozes(owner.id, snoozeOf({ goal, stretch }), NOW);
    const snooze = { kind: "snooze-passage", goalId: goal.id, id: essayId } as const;

    await expect(listed(owner, NOW)).resolves.toStrictEqual([WATER, "Rivers"]);

    await changeSnoozes(owner.id, { ...snooze, snoozed: true }, NOW);

    await expect(listed(owner, BEFORE_MIDNIGHT)).resolves.toStrictEqual([WATER]);
    await expect(listed(member, BEFORE_MIDNIGHT)).resolves.toStrictEqual([
      STRETCH,
      WATER,
      "Rivers",
    ]);
    await expect(listed(owner, TOKYO_MIDNIGHT)).resolves.toStrictEqual([STRETCH, WATER, "Rivers"]);

    await changeSnoozes(owner.id, { ...snooze, snoozed: true }, TOKYO_MIDNIGHT);
    await changeSnoozes(owner.id, { ...snooze, snoozed: false }, TOKYO_MIDNIGHT);

    await expect(listed(owner, TOKYO_MIDNIGHT)).resolves.toContain("Rivers");
  });

  test("is refused to someone who can't open the goal", async () => {
    const { owner, goal } = await morningTasks();
    const { essayId: id } = await testEssay(owner.id, goal.id, "Rivers", EVERY_DAY);
    await signIn(await testUser());

    await expect(
      changeSnoozesAction({ kind: "snooze-passage", goalId: goal.id, id, snoozed: true }),
    ).resolves.toStrictEqual({ kind: "problem", text: t("inbox.unavailable") });
  });
});

describe("the Inbox's tasks", () => {
  test("are unfinished ones of Active goals, for everyone they are open to", async () => {
    const morning = await morningTasks();
    const { owner, goal, tasksId, water } = morning;
    const member = await testUser();
    await addMember(owner, goal.id, member);

    await expect(listed(member)).resolves.toStrictEqual([STRETCH, WATER]);
    await expect(listed(await testUser())).resolves.toStrictEqual([]);

    await writePassageContents(owner.id, goal.id, tasksId, {
      kind: "check",
      id: water.id,
      checkedOff: true,
    });

    await expect(listed(member)).resolves.toStrictEqual([STRETCH]);

    await testData(owner).task(goal, "Sweep");
    await changeGoalStatus(owner.id, goal.id, "deleted");

    await expect(listed(owner)).resolves.toStrictEqual([]);
  });
});
