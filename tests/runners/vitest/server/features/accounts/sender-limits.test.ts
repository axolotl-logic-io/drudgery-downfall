import { like } from "drizzle-orm";
import { describe, expect, test } from "vitest";
import { sampleUserId } from "#tests/runners/vitest/shared/id-test-kit.ts";
import { clientKeyFromHeaders } from "@/server/features/accounts/client-key.ts";
import { countRequest, countSender } from "@/server/features/accounts/rate-limits.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { rateLimits } from "@/server/shared/db/tables/rate-limits.ts";

function newLimit(): Parameters<typeof countSender>[0] {
  return { name: `sender-test-${crypto.randomUUID()}`, requests: 1, windowMinutes: 15 };
}

async function keysOf(name: string): Promise<string[]> {
  const rows = await getDb()
    .select({ key: rateLimits.key })
    .from(rateLimits)
    .where(like(rateLimits.key, `${name}%`));
  return rows.map(({ key }) => key).toSorted();
}

describe("a limit on each sender", () => {
  // Another key would start every count again when it reaches production.
  test("keeps its counts under the same keys", async () => {
    const now = new Date();
    const limit = newLimit();
    const account = sampleUserId();
    const headers = new Headers();
    await countSender(limit, account, now);
    await countSender(limit, headers, now);
    await countRequest(limit, "anyone", now);

    await expect(keysOf(limit.name)).resolves.toStrictEqual([
      `${limit.name}:account:${account}`,
      `${limit.name}:anyone`,
      `${limit.name}:client:${clientKeyFromHeaders(headers)}`,
    ]);
  });

  test("counts an account apart from the network it uses", async () => {
    const now = new Date();
    const limit = newLimit();
    const account = sampleUserId();

    await expect(countSender(limit, account, now)).resolves.toBe("allowed");
    await expect(countSender(limit, account, now)).resolves.toBe("limited");
    await expect(countSender(limit, new Headers(), now)).resolves.toBe("allowed");
  });
});
