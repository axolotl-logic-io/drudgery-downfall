import { eq } from "drizzle-orm";
import type { HomePinChange } from "@/domain/features/home/home-pins.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import type { PinResult } from "@/domain/shared/pins.ts";
import { homePins } from "@/server/features/home/home-pins.ts";
import { expireOwnRead } from "@/server/shared/db/read-cache.ts";
import { users } from "@/server/shared/db/tables/users.ts";
import { writeTransaction } from "@/server/shared/db/write-transaction.ts";
import { withPinChange } from "@/util/features/passages/passage-pin-layout.ts";

// Pins, unpins or moves a Home widget. The account's row lock keeps two
// changes from saving over each other.
async function changeHomePins(
  user: UserId,
  change: HomePinChange,
): Promise<PinResult> {
  const result = await writeTransaction(
    "changeHomePins",
    async (tx): Promise<PinResult> => {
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
    },
  );
  if (result === "saved") {
    expireOwnRead(user, "home-pins");
  }
  return result;
}

export { changeHomePins };
