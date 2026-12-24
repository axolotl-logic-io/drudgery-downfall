// Snoozing a task in the Inbox, against the test database.
import { describe, expect, test } from "vitest";
import { changeSnoozesAction } from "@/actions/features/inbox/snooze-actions.ts";
import { INBOX_COPY } from "@/copy/features/inbox/inbox.ts";
import type { User } from "@/domain/features/accounts/user.ts";
import type { SnoozeChange } from "@/domain/features/inbox/inbox-task.ts";
import { awakeTasks } from "@/rules/features/inbox/inbox.ts";
import { saveTimeZone } from "@/server/features/accounts/user-writes.ts";
import { readActivityNow } from "@/server/features/health/health-reads.ts";
import { changeSnoozes } from "@/server/features/inbox/snooze-writes.ts";
import { addMember } from "../../../../../shared/stored-members-test-kit.ts";
import { testUser } from "../../../../../shared/test-database/user-test-kit.ts";
import { readInbox } from "../../shared/home-reads-test-kit.ts";
import { doesWriteExpireRead } from "../../shared/read-cache-test-kit.ts";
import { signIn } from "../../shared/session-test-kit.ts";
import { taskIdentity } from "../../shared/stored-check-off-test-kit.ts";
import {
  type Morning,
  morningTasks,
  NOW,
  streakGrimoireOf,
  TOKYO,
  TOKYO_MIDNIGHT,
} from "../../shared/streak-test-kit.ts";

const STRETCH = "Stretch";
const BEFORE_MIDNIGHT = new Date(TOKYO_MIDNIGHT.getTime() - 1);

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

    await expect(listed(owner, NOW)).resolves.toStrictEqual([STRETCH]);
    await expect(changeSnoozes(owner.id, snoozeOf(morning), NOW)).resolves.toBe(
      "saved",
    );

    await expect(listed(owner, BEFORE_MIDNIGHT)).resolves.toStrictEqual([]);
    await expect(streakGrimoireOf(owner, grimoire, NOW)).resolves.toStrictEqual(
      streaks,
    );
    await expect(listed(owner, TOKYO_MIDNIGHT)).resolves.toStrictEqual([
      STRETCH,
    ]);

    // Snoozing it again the next day hides it for that day.
    await changeSnoozes(owner.id, snoozeOf(morning), TOKYO_MIDNIGHT);

    await expect(listed(owner, TOKYO_MIDNIGHT)).resolves.toStrictEqual([]);
  });

  test("hides it only from whoever snoozed it", async () => {
    const morning = await morningTasks();
    const { owner, grimoire } = morning;
    const member = await testUser();
    await addMember(owner, grimoire.id, member);
    await changeSnoozes(owner.id, snoozeOf(morning));
    await changeSnoozes(member.id, { kind: "unsnooze-all" });

    await expect(listed(owner)).resolves.toStrictEqual([]);
    await expect(listed(member)).resolves.toStrictEqual([STRETCH]);

    await changeSnoozes(member.id, snoozeOf(morning));
    await changeSnoozes(owner.id, { kind: "unsnooze-all" });

    await expect(listed(owner)).resolves.toStrictEqual([STRETCH]);
    await expect(listed(member)).resolves.toStrictEqual([]);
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
    await expect(listed(owner)).resolves.toStrictEqual([]);
    await expect(
      changeSnoozesAction(snoozeOf(morning, false)),
    ).resolves.toStrictEqual(saved);
    await expect(listed(owner)).resolves.toStrictEqual([STRETCH]);

    await changeSnoozesAction(snoozeOf(morning));

    await expect(
      changeSnoozesAction({ kind: "unsnooze-all" }),
    ).resolves.toStrictEqual(saved);
    await expect(listed(owner)).resolves.toStrictEqual([STRETCH]);
    await expect(
      doesWriteExpireRead(
        () => readActivityNow(owner.id),
        () => changeSnoozesAction(snoozeOf(morning)),
      ),
    ).resolves.toBe(false);
  });

  test("refuses a task that doesn't repeat, and a request it can't read", async () => {
    const morning = await morningTasks();
    const { owner, grimoire, water } = morning;
    await signIn(owner);
    const { number } = taskIdentity(water);

    await expect(
      changeSnoozesAction({
        kind: "snooze",
        grimoireId: grimoire.id,
        number,
        snoozed: true,
      }),
    ).resolves.toStrictEqual({
      kind: "problem",
      text: INBOX_COPY.unavailable,
    });
    await expect(
      changeSnoozesAction({ kind: "snooze", number }),
    ).resolves.toStrictEqual({ kind: "problem", text: INBOX_COPY.failed });
  });
});
