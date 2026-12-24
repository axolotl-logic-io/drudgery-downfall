// What only Home shows, for a user with nothing and for one with grimoires.
import { describe, expect, test } from "vitest";
import type { User } from "@/domain/features/accounts/user.ts";
import { changeHomePins } from "@/server/features/home/home-pin-writes.ts";
import { readHome } from "@/server/features/home/home-reads.ts";
import { testData } from "../../../../../shared/test-database/data-test-kit.ts";
import { testUser } from "../../../../../shared/test-database/user-test-kit.ts";

const NAMES = ["First", "Second", "Third"] as const;

// A grimoire with a daily task.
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
    });

    await Promise.all(NAMES.map((name) => dailyGrimoire(user, name)));
    await changeHomePins(user.id, { kind: "pin", id: "vitals", pinned: true });

    const home = await readHome(user.id);

    expect(home.pins).toHaveLength(1);
    expect(home.streaks).toHaveLength(NAMES.length);
    expect(
      home.taskPassages.choices.filter(({ name }) => name === "Tasks"),
    ).toHaveLength(NAMES.length);
  });
});
