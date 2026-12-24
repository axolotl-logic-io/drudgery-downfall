// The read behind the header of every signed-in page.

import { describe, expect, test } from "vitest";
import type { GrimoireId } from "@/domain/shared/ids.ts";
import { readActivityNow } from "@/server/features/health/health-reads.ts";
import { readShell } from "@/server/features/site/shell-reads.ts";
import { startCurrentTimer } from "@/server/features/timer/current-timer-writes.ts";
import { getDb } from "@/server/shared/db/client.ts";
import {
  passageSchedules,
  passages,
} from "@/server/shared/db/tables/passages.ts";
import { requireTestCondition } from "../../../../../shared/condition-test-kit.ts";
import { addMember } from "../../../../../shared/stored-members-test-kit.ts";
import { testData } from "../../../../../shared/test-database/data-test-kit.ts";
import { testUser } from "../../../../../shared/test-database/user-test-kit.ts";
import { doesWriteExpireRead } from "../../shared/read-cache-test-kit.ts";

const POMODORO = { workMinutes: 25, breakMinutes: 5 };
const LAST_POSITION = 9;

async function scheduledPassage(
  grimoireId: GrimoireId,
  name: string,
  startMinute: number,
): Promise<string> {
  const db = getDb();
  const [passage] = await db
    .insert(passages)
    .values({ grimoireId, name, type: "tally", position: LAST_POSITION })
    .returning({ id: passages.id });
  requireTestCondition(passage !== undefined, "The passage did not save");
  await db.insert(passageSchedules).values({
    passageId: passage.id,
    days: [1, 2],
    startMinute,
    endMinute: startMinute + 1,
    color: 2,
  });
  return passage.id;
}

describe("what every signed-in page reads", () => {
  test("holds the activity and the schedules of the user's grimoires", async () => {
    const [owner, member] = await Promise.all([testUser(), testUser()]);
    const evening = await testData(owner).grimoire("Evening");
    const morning = await testData(member).grimoire("Morning");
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
        passageId: breakfast,
        name: "Breakfast",
        type: "tally",
        grimoireId: morning.id,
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
});
