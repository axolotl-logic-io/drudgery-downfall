import { eq } from "drizzle-orm";
import { describe, expect, test } from "vitest";
import { sampleUserId } from "#tests/runners/vitest/shared/id-test-kit.ts";
import { testUser } from "#tests/shared/test-database/user-test-kit.ts";
import { getDb, inTransaction } from "@/server/shared/db/client.ts";
import { sessions } from "@/server/shared/db/tables/sessions.ts";
import { users } from "@/server/shared/db/tables/users.ts";
import { databaseErrorCase } from "@/server/shared/errors/database-errors.ts";

describe("database client", () => {
  // Hosted Neon's HTTP driver has no transactions, so every database uses one
  // driver that has them.
  test("a transaction reads its own writes, commits, and rolls back on failure", async () => {
    expect.hasAssertions();

    const user = await testUser();
    await inTransaction(async (tx) => {
      await tx
        .update(users)
        .set({ name: "Committed" })
        .where(eq(users.id, user.id));
      const [saved] = await tx
        .select({ name: users.name })
        .from(users)
        .where(eq(users.id, user.id));

      expect(saved?.name).toBe("Committed");
    });
    const failure = new Error("Cancel this change");

    await expect(
      inTransaction(async (tx) => {
        await tx
          .update(users)
          .set({ name: "Rolled back" })
          .where(eq(users.id, user.id));
        throw failure;
      }),
    ).rejects.toBe(failure);

    const [saved] = await getDb()
      .select({ name: users.name })
      .from(users)
      .where(eq(users.id, user.id));

    expect(saved?.name).toBe("Committed");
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
