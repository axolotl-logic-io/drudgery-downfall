import type { UserId } from "@/domain/shared/ids.ts";
import type { PinResult } from "@/domain/shared/pins.ts";
import type { Transaction } from "@/server/shared/db/client.ts";
import {
  type Changed,
  expireAfterWrite,
  type OwnRead,
} from "@/server/shared/db/read-cache.ts";
import { writeTransaction } from "@/server/shared/db/write-transaction.ts";

// Runs user's change to some pins in a transaction, then expires the reads that
// show those pins when it saved.
async function writePins(
  name: string,
  user: UserId,
  pins: OwnRead | Changed,
  write: (tx: Transaction) => Promise<PinResult>,
): Promise<PinResult> {
  const result = await writeTransaction(name, write);
  expireAfterWrite(user, result === "saved", pins);
  return result;
}

export { writePins };
