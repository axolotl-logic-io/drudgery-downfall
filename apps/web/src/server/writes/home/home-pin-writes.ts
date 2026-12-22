import { eq } from "drizzle-orm";
import type { HomePinChange } from "@/domain/home/home-pins.ts";
import type { UserId } from "@/domain/ids.ts";
import type { PinResult } from "@/domain/pins.ts";
import { inTransaction } from "@/server/infrastructure/db/client.ts";
import { expireReads } from "@/server/infrastructure/db/read-cache.ts";
import { users } from "@/server/infrastructure/db/tables/users.ts";
import { withAppErrors } from "@/server/infrastructure/errors/to-app-error.ts";
import { homePins } from "@/shared/rules/home/home-pins.ts";
import { withPinChange } from "@/shared/rules/passages/passage-pin-layout.ts";

// Pins, unpins or moves a Home widget. The account's row lock keeps two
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

export { changeHomePins };
