import { eq } from "drizzle-orm";
import { getDb, inTransaction } from "@/db/client.ts";
import { expireReads, keepRead } from "@/db/read-cache.ts";
import { users } from "@/db/tables/users.ts";
import { withAppErrors } from "@/errors/to-app-error.ts";
import {
  type HomePin,
  type HomePinChange,
  homePins,
} from "@/home/home-pins.ts";
import type { UserId } from "@/ids.ts";
import { withPinChange } from "@/lists/list-pin-layout.ts";
import type { PinResult } from "@/shared/contracts/pins.ts";

// The user's pinned Home sections, in order.
async function readHomePins(user: UserId): Promise<readonly HomePin[]> {
  "use cache";
  keepRead(user, []);
  return await withAppErrors("readHomePins", async () => {
    const [row] = await getDb()
      .select({ pins: users.homePins })
      .from(users)
      .where(eq(users.id, user));
    return homePins(row?.pins);
  });
}

// Pins, unpins or moves a Home section. The account's row lock keeps two
// changes from saving over each other.
async function changeHomePins(
  user: UserId,
  change: HomePinChange,
): Promise<PinResult> {
  const result = await withAppErrors("changeHomePins", () =>
    inTransaction(async (tx): Promise<PinResult> => {
      const [row] = await tx
        .select({ pins: users.homePins })
        .from(users)
        .where(eq(users.id, user))
        .for("no key update");
      if (row === undefined) {
        return "missing";
      }
      const pins = homePins(row.pins);
      const changed = withPinChange(pins, change);
      if (changed === pins) {
        return "unchanged";
      }
      await tx
        .update(users)
        .set({ homePins: changed })
        .where(eq(users.id, user));
      return "saved";
    }),
  );
  if (result === "saved") {
    expireReads({ accounts: [user] });
  }
  return result;
}

export { changeHomePins, readHomePins };
