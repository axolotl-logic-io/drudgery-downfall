// The read of a passage's schedules, for its schedule dialog.
import { expect, test } from "vitest";
import { EVERY_DAY } from "@/constants/features/schedules/schedules.ts";
import { savePassage } from "@/server/db/features/passages/passage-writes.ts";
import { readPassageSchedules } from "@/server/db/features/schedules/passage-schedule-reads.ts";
import { savePassageSchedule } from "@/server/db/features/schedules/schedule-writes.ts";
import { requireTestCondition } from "../../support/test-condition.ts";
import { testData } from "../../support/test-database/data-test-kit.ts";
import { statementsOf } from "../../support/test-database/statement-test-kit.ts";
import { testUser } from "../../support/test-database/user-test-kit.ts";

const HOURS = [
  { startMinute: 480, endMinute: 720 },
  { startMinute: 1200, endMinute: 1260 },
] as const;

test("a passage's schedules take one statement, however many it has", async () => {
  const owner = await testUser();
  const { id: questId } = await testData(owner).quest("Household");
  const chores = await savePassage(owner.id, questId, {
    name: "Chores",
    type: "task",
  });
  requireTestCondition(
    typeof chores === "object" && "id" in chores,
    "The passage was not saved",
  );
  const address = { questId, listId: chores.id };
  async function read(): ReturnType<typeof readPassageSchedules> {
    return await readPassageSchedules(owner.id, address);
  }
  await expect(read()).resolves.toStrictEqual([]);
  await expect(statementsOf(read)).resolves.toHaveLength(1);

  await Promise.all(
    HOURS.map((hours) =>
      savePassageSchedule(owner.id, address, {
        days: [...EVERY_DAY],
        ...hours,
        color: 0,
      }),
    ),
  );

  await expect(read()).resolves.toHaveLength(HOURS.length);
  await expect(statementsOf(read)).resolves.toHaveLength(1);
});
