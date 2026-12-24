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
import { grimoires } from "@/server/shared/db/tables/grimoires.ts";
import { testData } from "../../../../../shared/test-database/data-test-kit.ts";
import { testUser } from "../../../../../shared/test-database/user-test-kit.ts";

const CREATED_AT = new Date("2026-03-04T05:06:07.089Z");
const NOW = new Date("2026-03-09T12:00:00.123Z");

describe("the parts of a statement", () => {
  test("give their columns' own types to whatever reads them", async () => {
    expect.hasAssertions();

    const user = await testUser();
    const grimoire = await testData(user).grimoire("Cellar", CREATED_AT);
    await testData(await testUser()).grimoire("Not theirs", CREATED_AT);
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
        open: [{ id: grimoire.id, createdAt: CREATED_AT, today: "2026-03-09" }],
      },
    ]);
  });

  test("find rows in the user's open and Active grimoires", async () => {
    expect.hasAssertions();

    const user = await testUser();
    const data = testData(user);
    const active = await data.grimoire("Cellar", CREATED_AT);
    const deleted = await data.grimoire("Attic", CREATED_AT);
    await getDb()
      .update(grimoires)
      .set({ status: "deleted" })
      .where(eq(grimoires.id, deleted.id));

    const read = await getDb()
      .with(clock(), openGrimoires(user.id))
      .select({
        name: grimoires.name,
        isOpen: inOpenGrimoire(grimoires.id),
        isActive: inActiveGrimoire(grimoires.id),
      })
      .from(grimoires)
      .where(inArray(grimoires.id, [active.id, deleted.id]))
      .orderBy(grimoires.name);

    expect(read).toStrictEqual([
      { name: "Attic", isOpen: true, isActive: false },
      { name: "Cellar", isOpen: true, isActive: true },
    ]);
  });
});
