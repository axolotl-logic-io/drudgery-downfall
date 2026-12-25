import { like } from "drizzle-orm";
import type { User } from "@/domain/features/accounts/user.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { rateLimits } from "@/server/shared/db/tables/rate-limits.ts";

async function countedFor(inviter: User): Promise<number[]> {
  const rows = await getDb()
    .select({ count: rateLimits.count })
    .from(rateLimits)
    .where(like(rateLimits.key, `%${inviter.id}`));
  return rows.map(({ count }) => count);
}

async function setCountedFor(inviter: User, count: number): Promise<void> {
  await getDb()
    .update(rateLimits)
    .set({ count })
    .where(like(rateLimits.key, `%${inviter.id}`));
}

export { countedFor, setCountedFor };
