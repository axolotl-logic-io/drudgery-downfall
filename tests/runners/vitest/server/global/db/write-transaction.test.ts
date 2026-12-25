// Which failed writes run again.
import { sql } from "drizzle-orm";
import { expect, test, vi } from "vitest";
import { spyOnErrorLog } from "#tests/runners/vitest/server/shared/error-log-test-kit.ts";
import type { Transaction } from "@/server/shared/db/client.ts";
import { writeTransaction } from "@/server/shared/db/write-transaction.ts";
import { AppError } from "@/util/shared/app-error.ts";

const DEADLOCK = "40P01";

// Fails the transaction as Postgres does, with the SQLSTATE code.
async function failWith(tx: Transaction, code: string): Promise<never> {
  await tx.execute(
    sql.raw(`do $$ begin raise exception using errcode = '${code}'; end $$`),
  );
  throw new Error("The statement should have failed");
}

test.for([DEADLOCK, "40001"])(
  "a write that Postgres ends with %s runs again",
  async (code) => {
    const work = vi
      .fn<(tx: Transaction) => Promise<string>>()
      .mockImplementationOnce((tx) => failWith(tx, code))
      .mockResolvedValue("saved");

    await expect(writeTransaction("write", work)).resolves.toBe("saved");
    expect(work).toHaveBeenCalledTimes(2);
  },
);

test.for([
  { code: DEADLOCK, runs: 2 },
  { code: "23505", runs: 1 },
])(
  "a write that keeps failing with $code runs $runs times",
  async ({ code, runs }) => {
    const log = spyOnErrorLog();
    const work = vi.fn((tx: Transaction) => failWith(tx, code));

    await expect(writeTransaction("write", work)).rejects.toThrow(AppError);
    expect(work).toHaveBeenCalledTimes(runs);
    expect(log).toHaveBeenCalledTimes(1);
  },
);
