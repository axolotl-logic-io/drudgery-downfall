import { eq, inArray, sql } from "drizzle-orm";
import { describe, expect, test } from "vitest";
import { testData } from "#tests/shared/test-database/data-test-kit.ts";
import { testUser } from "#tests/shared/test-database/user-test-kit.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { databaseInstant } from "@/server/shared/db/database-clock.ts";
import {
  CLOCK,
  clock,
  inActiveGoal,
  inOpenGoal,
  OPEN_GOALS,
  openGoals,
} from "@/server/shared/db/open-goals.ts";
import { readRows } from "@/server/shared/db/read-rows.ts";
import { goals } from "@/server/shared/db/tables/goals.ts";

const CREATED_AT = new Date("2026-03-04T05:06:07.089Z");
const NOW = new Date("2026-03-09T12:00:00.123Z");

describe("the parts of a statement", () => {
  test("give their columns' own types to whatever reads them", async () => {
    const user = await testUser();
    const goal = await testData(user).goal("Cellar", CREATED_AT);
    await testData(await testUser()).goal("Not theirs", CREATED_AT);
    const { id, createdAt, today } = OPEN_GOALS.columns;

    const read = await getDb()
      .with(clock(databaseInstant(NOW)), openGoals(user.id))
      .select({
        now: CLOCK.columns.now,
        open: readRows({ id, createdAt, today: sql<string>`${today}::text` }, (select) =>
          select.from(OPEN_GOALS.table).orderBy(createdAt, id),
        ),
      })
      .from(CLOCK.table);

    expect(read).toStrictEqual([
      {
        now: NOW,
        open: [{ id: goal.id, createdAt: CREATED_AT, today: "2026-03-09" }],
      },
    ]);
  });

  test("find rows in the user's open and Active goals", async () => {
    const user = await testUser();
    const data = testData(user);
    const active = await data.goal("Cellar", CREATED_AT);
    const deleted = await data.goal("Attic", CREATED_AT);
    await getDb().update(goals).set({ status: "deleted" }).where(eq(goals.id, deleted.id));

    const read = await getDb()
      .with(clock(), openGoals(user.id))
      .select({
        name: goals.name,
        isOpen: inOpenGoal(goals.id),
        isActive: inActiveGoal(goals.id),
      })
      .from(goals)
      .where(inArray(goals.id, [active.id, deleted.id]))
      .orderBy(goals.name);

    expect(read).toStrictEqual([
      { name: "Attic", isOpen: true, isActive: false },
      { name: "Cellar", isOpen: true, isActive: true },
    ]);
  });
});
