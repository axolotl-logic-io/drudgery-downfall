// Snoozing a task in the Inbox, against the test database.
import { describe, expect, test } from "vitest";
import { readInbox } from "#tests/runners/vitest/server/shared/home-reads-test-kit.ts";
import { lockGrimoire } from "#tests/runners/vitest/server/shared/lock-test-kit.ts";
import {
  type Morning,
  NOW,
} from "#tests/runners/vitest/server/shared/morning-test-kit.ts";
import { doesWriteExpireRead } from "#tests/runners/vitest/server/shared/read-cache-test-kit.ts";
import { signIn } from "#tests/runners/vitest/server/shared/session-test-kit.ts";
import { taskIdentity } from "#tests/runners/vitest/server/shared/stored-check-off-test-kit.ts";
import {
  morningTasks,
  streakGrimoireOf,
  TOKYO,
  TOKYO_MIDNIGHT,
} from "#tests/runners/vitest/server/shared/streak-test-kit.ts";
import { addMember } from "#tests/shared/stored-members-test-kit.ts";
import { testData } from "#tests/shared/test-database/data-test-kit.ts";
import { testUser } from "#tests/shared/test-database/user-test-kit.ts";
import { changeSnoozesAction } from "@/actions/features/inbox/snooze-actions.ts";
import { INBOX_COPY } from "@/copy/features/inbox/inbox.ts";
import type { User } from "@/domain/features/accounts/user.ts";
import type { SnoozeChange } from "@/domain/features/inbox/inbox-task.ts";
import { awakeTasks } from "@/rules/features/inbox/inbox.ts";
import { saveTimeZone } from "@/server/features/accounts/user-writes.ts";
import { changeGrimoireStatus } from "@/server/features/grimoires/grimoire-writes.ts";
import { readActivityNow } from "@/server/features/health/health-reads.ts";
import { changeSnoozes } from "@/server/features/inbox/snooze-writes.ts";
import { writePassageContents } from "@/server/features/passages/task-writes.ts";
import { inTransaction } from "@/server/shared/db/client.ts";

const STRETCH = "Stretch";
const WATER = "Water the plants";
const BEFORE_MIDNIGHT = new Date(TOKYO_MIDNIGHT.getTime() - 1);

// Above what the database keeps for a task's number.
const HUGE_NUMBER = 3_000_000_000;

function snoozeOf(
  { grimoire, stretch }: Morning,
  isSnoozed = true,
): SnoozeChange {
  const { number } = taskIdentity(stretch);
  return {
    kind: "snooze",
    grimoireId: grimoire.id,
    number,
    snoozed: isSnoozed,
  };
}

// The tasks the user's Inbox lists at an instant, now unless given.
async function listed(user: User, at?: Date): Promise<readonly string[]> {
  return awakeTasks(await readInbox(user.id, at)).map(({ text }) => text);
}

describe("snoozing a task", () => {
  test("hides it until midnight in its grimoire and leaves its streak alone", async () => {
    const morning = await morningTasks("weekly");
    const { owner, grimoire } = morning;
    await saveTimeZone(owner.id, TOKYO);
    const streaks = await streakGrimoireOf(owner, grimoire, NOW);

    await expect(listed(owner, NOW)).resolves.toStrictEqual([STRETCH, WATER]);
    await expect(changeSnoozes(owner.id, snoozeOf(morning), NOW)).resolves.toBe(
      "saved",
    );

    await expect(listed(owner, BEFORE_MIDNIGHT)).resolves.toStrictEqual([
      WATER,
    ]);
    await expect(streakGrimoireOf(owner, grimoire, NOW)).resolves.toStrictEqual(
      streaks,
    );
    await expect(listed(owner, TOKYO_MIDNIGHT)).resolves.toStrictEqual([
      STRETCH,
      WATER,
    ]);

    // Snoozing it again the next day hides it for that day.
    await changeSnoozes(owner.id, snoozeOf(morning), TOKYO_MIDNIGHT);

    await expect(listed(owner, TOKYO_MIDNIGHT)).resolves.toStrictEqual([WATER]);
  });

  test("doesn't wait for a change to its grimoire", async () => {
    const morning = await morningTasks();
    const { owner, grimoire } = morning;

    await inTransaction(async (tx) => {
      await lockGrimoire(tx, grimoire.id);

      await expect(changeSnoozes(owner.id, snoozeOf(morning))).resolves.toBe(
        "saved",
      );
    });
  });

  test("hides it only from whoever snoozed it", async () => {
    const morning = await morningTasks();
    const { owner, grimoire } = morning;
    const member = await testUser();
    await addMember(owner, grimoire.id, member);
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
    await expect(
      changeSnoozesAction(snoozeOf(morning, false)),
    ).resolves.toStrictEqual(saved);
    await expect(listed(owner)).resolves.toStrictEqual([STRETCH, WATER]);

    await changeSnoozesAction(snoozeOf(morning));

    await expect(
      changeSnoozesAction({ kind: "unsnooze-all" }),
    ).resolves.toStrictEqual(saved);
    await expect(listed(owner)).resolves.toStrictEqual([STRETCH, WATER]);
    await expect(
      doesWriteExpireRead(
        () => readActivityNow(owner.id),
        () => changeSnoozesAction(snoozeOf(morning)),
      ),
    ).resolves.toBe(false);
  });

  test("hides a task that doesn't repeat until midnight in its grimoire", async () => {
    const { owner, grimoire, water } = await morningTasks();
    await saveTimeZone(owner.id, TOKYO);
    const { number } = taskIdentity(water);
    await changeSnoozes(
      owner.id,
      { kind: "snooze", grimoireId: grimoire.id, number, snoozed: true },
      NOW,
    );

    await expect(listed(owner, BEFORE_MIDNIGHT)).resolves.toStrictEqual([
      STRETCH,
    ]);
    await expect(listed(owner, TOKYO_MIDNIGHT)).resolves.toStrictEqual([
      STRETCH,
      WATER,
    ]);
  });

  test("refuses a task of a grimoire that isn't Active, and a request it can't read", async () => {
    const morning = await morningTasks();
    const { owner, grimoire } = morning;
    await signIn(owner);
    await changeGrimoireStatus(owner.id, grimoire.id, "deleted");

    await expect(changeSnoozesAction(snoozeOf(morning))).resolves.toStrictEqual(
      {
        kind: "problem",
        text: INBOX_COPY.unavailable,
      },
    );
    await expect(
      changeSnoozesAction({ kind: "snooze", grimoireId: grimoire.id }),
    ).resolves.toStrictEqual({ kind: "problem", text: INBOX_COPY.failed });
    await expect(
      changeSnoozesAction({ ...snoozeOf(morning), number: HUGE_NUMBER }),
    ).resolves.toStrictEqual({ kind: "problem", text: INBOX_COPY.failed });
  });
});

describe("the Inbox's tasks", () => {
  test("are unfinished ones of Active grimoires, for everyone they are open to", async () => {
    const morning = await morningTasks();
    const { owner, grimoire, passageId, water } = morning;
    const member = await testUser();
    await addMember(owner, grimoire.id, member);

    await expect(listed(member)).resolves.toStrictEqual([STRETCH, WATER]);
    await expect(listed(await testUser())).resolves.toStrictEqual([]);

    await writePassageContents(owner.id, grimoire.id, passageId, {
      kind: "check",
      id: water.id,
      checkedOff: true,
    });

    await expect(listed(member)).resolves.toStrictEqual([STRETCH]);

    await testData(owner).task(grimoire, "Sweep");
    await changeGrimoireStatus(owner.id, grimoire.id, "deleted");

    await expect(listed(owner)).resolves.toStrictEqual([]);
  });
});
