import { describe, expect, test } from "vitest";
import { testData } from "#tests/shared/test-database/data-test-kit.ts";
import { testUser } from "#tests/shared/test-database/user-test-kit.ts";
import type { User } from "@/domain/features/accounts/user.ts";
import { readHome } from "@/server/features/home/home-reads.ts";
import { changeWidgetPins } from "@/server/features/pins/widget-pin-writes.ts";
import { HOME_PAGE } from "@/server/features/pins/widget-pins.ts";

const NAMES = ["First", "Second", "Third"] as const;

async function dailyGrimoire(owner: User, name: string): Promise<void> {
  const grimoire = await testData(owner).grimoire(name);
  await testData(owner).task(grimoire, "Water the fern", "daily");
}

describe("the read of what only Home shows", () => {
  test("has nothing at first, and then the user's pins and streaks", async () => {
    const user = await testUser();

    await expect(readHome(user.id)).resolves.toMatchObject({
      pins: [],
      streaks: [],
      oneOffs: [],
      snoozes: [],
      taskPassages: { choices: [], defaultId: undefined },
      moveGrimoires: [],
    });

    await Promise.all(NAMES.map((name) => dailyGrimoire(user, name)));
    await changeWidgetPins(user.id, HOME_PAGE, { kind: "pin", id: "vitals", pinned: true });

    const home = await readHome(user.id);

    expect(home.pins).toHaveLength(1);
    expect(home.streaks).toHaveLength(NAMES.length);
    expect(home.taskPassages.choices.filter(({ name }) => name === "Tasks")).toHaveLength(
      NAMES.length,
    );
    expect(new Set(home.moveGrimoires.map(({ name }) => name))).toStrictEqual(new Set(NAMES));
  });
});
