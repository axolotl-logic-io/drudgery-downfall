import { describe, expect, test } from "vitest";
import { testData } from "#tests/shared/test-database/data-test-kit.ts";
import { testUser } from "#tests/shared/test-database/user-test-kit.ts";
import type { User } from "@/domain/features/accounts/user.ts";
import { readHome } from "@/server/features/home/home-reads.ts";
import { changeWidgetPins } from "@/server/features/pins/widget-pin-writes.ts";
import { HOME_PAGE } from "@/server/features/pins/widget-pins.ts";
import { pinRows } from "@/shared/features/pins/pin-layout.ts";

const NAMES = ["First", "Second", "Third"] as const;

async function dailyGoal(owner: User, name: string): Promise<void> {
  const goal = await testData(owner).goal(name);
  await testData(owner).task(goal, "Water the fern", "daily");
}

describe("the read of what only Home shows", () => {
  test("has only the Menu at first, and then the user's pins and streaks", async () => {
    const user = await testUser();

    await expect(readHome(user.id)).resolves.toMatchObject({
      pins: [{ id: "inbox", row: 0 }],
      goals: [],
      tasks: [],
      parts: [],
      records: [],
      snoozes: [],
      moveGoals: [],
    });

    await Promise.all(NAMES.map((name) => dailyGoal(user, name)));
    await changeWidgetPins(user.id, HOME_PAGE, { kind: "pin", id: "vitals", pinned: true });

    const home = await readHome(user.id);

    expect(pinRows(home.pins)).toStrictEqual([["inbox"], ["vitals"]]);
    expect(home.goals).toHaveLength(NAMES.length);
    expect(new Set(home.moveGoals.map(({ name }) => name))).toStrictEqual(new Set(NAMES));
  });
});
