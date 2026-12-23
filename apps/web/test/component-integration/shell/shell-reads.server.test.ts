// The read behind the header of every signed-in page.

import { describe, expect, test } from "vitest";
import type { UserId } from "@/domain/shared/ids.ts";
import { readFeedbackTotals } from "@/server/db/features/experience/experience-reads.ts";
import { readActivityNow } from "@/server/db/features/health/health-reads.ts";
import { readScheduleHeader } from "@/server/db/features/schedules/schedule-reads.ts";
import { readShell } from "@/server/db/features/shell/shell-reads.ts";
import { startCurrentTimer } from "@/server/db/features/timer/current-timer-writes.ts";
import { getDb } from "@/server/db/shared/client.ts";
import { passageSchedules, passages } from "@/server/db/tables/passages.ts";
import { addMember } from "../../support/grimoires/grimoire-members-test-kit.ts";
import { requireTestCondition } from "../../support/test-condition.ts";
import { testData } from "../../support/test-database/data-test-kit.ts";
import { statementsOf } from "../../support/test-database/statement-test-kit.ts";
import { testUser } from "../../support/test-database/user-test-kit.ts";
import { doesWriteExpireRead } from "../test-database/read-cache-test-kit.ts";

const POMODORO = { workMinutes: 25, breakMinutes: 5 };
const LAST_POSITION = 9;

async function scheduledPassage(
  questId: string,
  name: string,
  startMinute: number,
): Promise<string> {
  const db = getDb();
  const [passage] = await db
    .insert(passages)
    .values({ questId, name, type: "tally", position: LAST_POSITION })
    .returning({ id: passages.id });
  requireTestCondition(passage !== undefined, "The passage did not save");
  await db.insert(passageSchedules).values({
    listId: passage.id,
    days: [1, 2],
    startMinute,
    endMinute: startMinute + 1,
    color: 2,
  });
  return passage.id;
}

function readHeaderInUtc(user: UserId): Promise<unknown> {
  return readScheduleHeader(user, "UTC");
}

describe("what every signed-in page reads", () => {
  test("holds the activity and the schedules of the user's quests", async () => {
    const [owner, member] = await Promise.all([testUser(), testUser()]);
    const evening = await testData(owner).quest("Evening");
    const morning = await testData(member).quest("Morning");
    await addMember(owner, evening.id, member);
    await scheduledPassage(evening.id, "Supper", 2);
    const breakfast = await scheduledPassage(morning.id, "Breakfast", 1);
    const shell = await readShell(member.id);

    expect(shell.activity).toMatchObject(await readActivityNow(member.id));
    expect(shell.schedules).toStrictEqual([
      {
        id: expect.any(String),
        days: [1, 2],
        startMinute: 1,
        endMinute: 2,
        color: 2,
        listId: breakfast,
        name: "Breakfast",
        type: "tally",
        questId: morning.id,
        grimoire: "Morning",
        ownerTimeZone: "UTC",
      },
      expect.objectContaining({ name: "Supper", grimoire: "Evening" }),
    ]);
    expect((await readShell(owner.id)).schedules).toStrictEqual([
      expect.objectContaining({ name: "Supper" }),
    ]);
  });

  test("a new timer leaves it kept", async () => {
    const user = await testUser();

    await expect(
      doesWriteExpireRead(
        () => readShell(user.id),
        () => startCurrentTimer(user.id, POMODORO, false),
      ),
    ).resolves.toBe(false);
  });

  test.for([
    ["readShell", readShell],
    ["readActivityNow", readActivityNow],
    ["readFeedbackTotals", readFeedbackTotals],
    ["readScheduleHeader", readHeaderInUtc],
  ] as const)(
    "%s takes one statement, however much the user has",
    async ([, read]) => {
      const user = await testUser();

      await expect(statementsOf(() => read(user.id))).resolves.toHaveLength(1);

      const [first, second] = await Promise.all([
        testData(user).quest("Morning"),
        testData(user).quest("Evening"),
      ]);
      await scheduledPassage(first.id, "Breakfast", 1);
      await scheduledPassage(second.id, "Supper", 2);

      await expect(statementsOf(() => read(user.id))).resolves.toHaveLength(1);
    },
  );
});
