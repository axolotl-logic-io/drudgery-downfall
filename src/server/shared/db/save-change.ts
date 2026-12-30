import type { UserId } from "@/domain/shared/ids.ts";
import type { Transaction } from "@/server/shared/db/client.ts";
import { type Changed, expireAfterWrite, type OwnRead } from "@/server/shared/db/read-cache.ts";
import { type WriteOptions, writeTransaction } from "@/server/shared/db/write-transaction.ts";

/** How a write ended, when a save has nothing more to say. */
interface WriteResult<Refusal extends string = "missing"> {
  readonly kind: "saved" | Refusal;
}

interface ChangeOptions extends WriteOptions {
  readonly name: string;
  readonly user: UserId;
  /** What a save changes. The work can add to its lists. */
  readonly changed: OwnRead | Changed;
}

/**
 * Runs the work in one transaction, then expires the cached reads that it made
 * outdated. A refusal expires the user's own reads, because their page offered
 * something that the site no longer allows.
 */
async function saveChange<Result extends { readonly kind: string }>(
  { name, user, changed, ...options }: ChangeOptions,
  work: (tx: Transaction) => Promise<Result>,
): Promise<Result> {
  const result = await writeTransaction(name, work, user, options);
  expireAfterWrite(user, result, changed);
  return result;
}

export type { WriteResult };
export { saveChange };
