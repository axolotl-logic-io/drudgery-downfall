import { eq, sql } from "drizzle-orm";
import { describe, expect, test, vi } from "vitest";
import { sampleUserId } from "#tests/runners/vitest/shared/id-test-kit.ts";
import { testUser } from "#tests/shared/test-database/user-test-kit.ts";
import { getDb, getPool, inTransaction } from "@/server/shared/db/client.ts";
import { sessions } from "@/server/shared/db/tables/sessions.ts";
import { users } from "@/server/shared/db/tables/users.ts";
import { databaseErrorCase } from "@/server/shared/errors/database-errors.ts";

describe("database client", () => {
  test("a transaction rolls back on failure", async () => {
    const user = await testUser();
    const failure = new Error("Cancel this change");

    await expect(
      inTransaction(async (tx) => {
        await tx.update(users).set({ name: "Rolled back" }).where(eq(users.id, user.id));
        throw failure;
      }),
    ).rejects.toBe(failure);

    const [saved] = await getDb()
      .select({ name: users.name })
      .from(users)
      .where(eq(users.id, user.id));

    expect(saved?.name).toBeNull();
  });

  test("a transaction's statements have a limit, and other statements don't", async () => {
    const shown = sql`select current_setting('statement_timeout') as "limit"`;
    const { rows: inside } = await inTransaction((tx) =>
      tx.execute<Record<string, unknown>>(shown),
    );
    const { rows: outside } = await getDb().execute<Record<string, unknown>>(shown);

    expect(inside).toStrictEqual([{ limit: "20s" }]);
    expect(outside).toStrictEqual([{ limit: "0" }]);
  });

  test("a wait for a connection of a full pool ends", async () => {
    const pool = getPool();
    const clients = await Promise.all(
      Array.from({ length: pool.options.max }, () => pool.connect()),
    );
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    try {
      const waiting = expect(
        inTransaction(() => Promise.resolve()).catch(databaseErrorCase),
      ).resolves.toBe("database-unreachable");
      await vi.runAllTimersAsync();
      await waiting;
    } finally {
      vi.useRealTimers();
      for (const client of clients) {
        client.release();
      }
    }
  });

  test("a transaction that can't begin gives its connection back", async () => {
    const pool = getPool();
    const client = await pool.connect();
    const failure = new Error("The connection closed");
    const query = vi.spyOn(client, "query").mockRejectedValueOnce(failure);
    client.release();

    await expect(inTransaction(() => Promise.resolve())).rejects.toMatchObject({
      cause: failure,
    });

    expect(query).toHaveBeenCalledTimes(1);
    expect(pool.idleCount).toBe(pool.totalCount);
  });

  test("a native PostgreSQL constraint error is a failed query", async () => {
    const failure = await getDb()
      .insert(sessions)
      .values({
        token: crypto.randomUUID(),
        userId: sampleUserId(),
        expiresAt: new Date(),
      })
      .then(
        () => undefined,
        (error: unknown) => error,
      );

    expect(failure).toBeDefined();
    expect(databaseErrorCase(failure)).toBe("database-query-failed");
  });
});
