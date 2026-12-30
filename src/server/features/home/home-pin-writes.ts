import { eq } from "drizzle-orm";
import type { HomePinChange } from "@/domain/features/home/home-pins.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import type { PinResult } from "@/domain/shared/pins.ts";
import { homePins } from "@/server/features/home/home-pins.ts";
import { saveChange } from "@/server/shared/db/save-change.ts";
import { users } from "@/server/shared/db/tables/users.ts";
import { withPinChange } from "@/shared/features/passages/passage-pin-layout.ts";

function changeHomePins(user: UserId, change: HomePinChange): Promise<PinResult> {
  return saveChange(
    { name: "changeHomePins", user, changed: "home-pins" },
    async (tx): Promise<PinResult> => {
      const [row] = await tx
        .select({ pins: users.homePins })
        .from(users)
        .where(eq(users.id, user))
        .for("no key update");
      const pins = homePins(row?.pins);
      const changed = withPinChange(pins, change);
      if (changed === pins) {
        return { kind: "unchanged" };
      }
      await tx.update(users).set({ homePins: changed }).where(eq(users.id, user));
      return { kind: "saved" };
    },
  );
}

export { changeHomePins };
