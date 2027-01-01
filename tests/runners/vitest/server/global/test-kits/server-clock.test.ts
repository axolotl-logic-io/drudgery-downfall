import { sql } from "drizzle-orm";
import { expect, test } from "vitest";
import { z } from "zod";
import { TEST_CLOCK_START } from "#tests/runners/vitest/server/shared/server-clock-test-kit.ts";
import { testData } from "#tests/shared/test-database/data-test-kit.ts";
import { testUser } from "#tests/shared/test-database/user-test-kit.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { MS_PER_DAY, MS_PER_MINUTE } from "@/shared/constants/time.ts";

const DATABASE_TIMES = z.tuple([z.object({ now: z.coerce.date(), statement: z.coerce.date() })]);
const HALF_A_DAY: number = MS_PER_DAY / 2;

test("the database, a new row and Date tell the tests' time, before midnight", async () => {
  const { rows } = await getDb().execute<Record<string, unknown>>(
    sql`select now() as "now", statement_timestamp() as "statement"`,
  );
  const { createdAt } = await testData(await testUser()).goal();
  const date = Date.now();
  const [{ now, statement }] = DATABASE_TIMES.parse(rows);

  for (const time of [now, statement, createdAt]) {
    expect(Math.abs(date - time.getTime())).toBeLessThan(MS_PER_MINUTE);
  }

  expect(date - TEST_CLOCK_START.getTime()).toBeLessThan(HALF_A_DAY);
});
