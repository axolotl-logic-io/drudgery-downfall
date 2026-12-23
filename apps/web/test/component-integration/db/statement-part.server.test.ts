import { eq, inArray, sql } from "drizzle-orm";
import { describe, expect, test } from "vitest";
import { getDb } from "@/server/shared/db/client.ts";
import { databaseInstant } from "@/server/shared/db/database-clock.ts";
import {
  CLOCK,
  clock,
  inActiveGrimoire,
  inOpenGrimoire,
  OPEN_GRIMOIRES,
  openGrimoires,
} from "@/server/shared/db/open-grimoires.ts";
import { readRows } from "@/server/shared/db/read-rows.ts";
import { quests } from "@/server/shared/db/tables/grimoires.ts";
import { testData } from "../../support/test-database/data-test-kit.ts";
import { testUser } from "../../support/test-database/user-test-kit.ts";

const CREATED_AT = new Date("2026-03-04T05:06:07.089Z");
const NOW = new Date("2026-03-09T12:00:00.123Z");

describe("the parts of a statement", () => {
  test("give their columns' own types to whatever reads them", async () => {
    expect.hasAssertions();

    const user = await testUser();
    const quest = await testData(user).quest("Cellar", CREATED_AT);
    await testData(await testUser()).quest("Not theirs", CREATED_AT);
    const { id, createdAt, today } = OPEN_GRIMOIRES.columns;

    const read = await getDb()
      .with(clock(databaseInstant(NOW)), openGrimoires(user.id))
      .select({
        now: CLOCK.columns.now,
        open: readRows(
          { id, createdAt, today: sql<string>`${today}::text` },
          (select) => select.from(OPEN_GRIMOIRES.table).orderBy(createdAt, id),
        ),
      })
      .from(CLOCK.table);

    expect(read).toStrictEqual([
      {
        now: NOW,
        open: [{ id: quest.id, createdAt: CREATED_AT, today: "2026-03-09" }],
      },
    ]);
  });

  test("find rows in the user's open and Active grimoires", async () => {
    expect.hasAssertions();

    const user = await testUser();
    const data = testData(user);
    const active = await data.quest("Cellar", CREATED_AT);
    const deleted = await data.quest("Attic", CREATED_AT);
    await getDb()
      .update(quests)
      .set({ status: "deleted" })
      .where(eq(quests.id, deleted.id));

    const read = await getDb()
      .with(clock(), openGrimoires(user.id))
      .select({
        name: quests.name,
        isOpen: inOpenGrimoire(quests.id),
        isActive: inActiveGrimoire(quests.id),
      })
      .from(quests)
      .where(inArray(quests.id, [active.id, deleted.id]))
      .orderBy(quests.name);

    expect(read).toStrictEqual([
      { name: "Attic", isOpen: true, isActive: false },
      { name: "Cellar", isOpen: true, isActive: true },
    ]);
  });
});
