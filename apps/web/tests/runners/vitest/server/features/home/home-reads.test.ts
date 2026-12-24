// What only Home shows, for a user with nothing and for one with grimoires.
import { describe, expect, test } from "vitest";
import { EVERY_DAY } from "@/constants/features/schedules/schedules.ts";
import type { User } from "@/domain/features/accounts/user.ts";
import { changeHomePins } from "@/server/features/home/home-pin-writes.ts";
import { readHome } from "@/server/features/home/home-reads.ts";
import { savePassageSchedule } from "@/server/features/schedules/schedule-writes.ts";
import { testData } from "../../../../../shared/test-database/data-test-kit.ts";
import { startingPassages } from "../../../../../shared/test-database/page-reads-test-kit.ts";
import { testUser } from "../../../../../shared/test-database/user-test-kit.ts";

const UTC = "UTC";
const NAMES = ["First", "Second", "Third"] as const;

// A grimoire with a daily task in a passage scheduled every day.
async function scheduledGrimoire(owner: User, name: string): Promise<void> {
  const grimoire = await testData(owner).grimoire(name);
  await testData(owner).task(grimoire, "Water the fern", "daily");
  const { tasks } = await startingPassages(owner.id, grimoire.id);
  await savePassageSchedule(
    owner.id,
    { grimoireId: grimoire.id, passageId: tasks.id },
    { days: [...EVERY_DAY], startMinute: 480, endMinute: 720, color: 0 },
  );
}

describe("the read of what only Home shows", () => {
  test("has nothing at first, and then the user's pins, streaks and scheduled tasks", async () => {
    const user = await testUser();

    await expect(readHome(user.id, UTC)).resolves.toMatchObject({
      pins: [],
      streaks: [],
      taskPassages: { choices: [], defaultId: undefined },
      todayTasks: [],
    });

    await Promise.all(NAMES.map((name) => scheduledGrimoire(user, name)));
    await changeHomePins(user.id, { kind: "pin", id: "vitals", pinned: true });

    const home = await readHome(user.id, UTC);

    expect(home.pins).toHaveLength(1);
    expect(home.streaks).toHaveLength(NAMES.length);
    expect(
      home.taskPassages.choices.filter(({ name }) => name === "Tasks"),
    ).toHaveLength(NAMES.length);
    expect(home.todayTasks).toHaveLength(NAMES.length);
  });
});
