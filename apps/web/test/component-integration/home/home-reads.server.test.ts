// Home sends one statement of its own, whatever the user has.
import { describe, expect, test } from "vitest";
import { EVERY_DAY } from "@/constants/features/schedules/schedules.ts";
import type { User } from "@/domain/features/accounts/user.ts";
import { changeHomePins } from "@/server/db/features/home/home-pin-writes.ts";
import { readHome } from "@/server/db/features/home/home-reads.ts";
import { savePassageSchedule } from "@/server/db/features/schedules/schedule-writes.ts";
import { requireTestCondition } from "../../support/test-condition.ts";
import { testData } from "../../support/test-database/data-test-kit.ts";
import { readPassages } from "../../support/test-database/page-reads-test-kit.ts";
import { statementsOf } from "../../support/test-database/statement-test-kit.ts";
import { testUser } from "../../support/test-database/user-test-kit.ts";

const UTC = "UTC";
const NAMES = ["First", "Second", "Third"] as const;

// A grimoire with a daily task in a passage scheduled every day.
async function scheduledGrimoire(owner: User, name: string): Promise<void> {
  const quest = await testData(owner).quest(name);
  await testData(owner).task(quest, "Water the fern", "daily");
  const [tasks] = await readPassages(owner.id, quest.id);
  requireTestCondition(tasks !== undefined, "The quest has no Tasks passage");
  await savePassageSchedule(
    owner.id,
    { questId: quest.id, listId: tasks.id },
    { days: [...EVERY_DAY], startMinute: 480, endMinute: 720, color: 0 },
  );
}

describe("the read of what only Home shows", () => {
  test("sends one statement, however many grimoires, streaks and schedules there are", async () => {
    const user = await testUser();

    await expect(
      statementsOf(() => readHome(user.id, UTC)),
    ).resolves.toHaveLength(1);
    await expect(readHome(user.id, UTC)).resolves.toMatchObject({
      pins: [],
      streaks: [],
      taskPassages: { choices: [], defaults: {} },
      todayTasks: [],
    });

    await Promise.all(NAMES.map((name) => scheduledGrimoire(user, name)));
    await changeHomePins(user.id, { kind: "pin", id: "vitals", pinned: true });

    await expect(
      statementsOf(() => readHome(user.id, UTC)),
    ).resolves.toHaveLength(1);

    const home = await readHome(user.id, UTC);

    expect(home.pins).toHaveLength(1);
    expect(home.streaks).toHaveLength(NAMES.length);
    expect(
      home.taskPassages.choices.filter(({ name }) => name === "Tasks"),
    ).toHaveLength(NAMES.length);
    expect(home.todayTasks).toHaveLength(NAMES.length);
  });
});
