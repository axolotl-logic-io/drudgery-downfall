import { eq } from "drizzle-orm";
import type { PinChange } from "@/domain/features/passages/passage-pin-layout.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import type { PinResult } from "@/domain/shared/pins.ts";
import { type WidgetPage, widgetPins } from "@/server/features/pins/widget-pins.ts";
import { saveChange } from "@/server/shared/db/save-change.ts";
import { users } from "@/server/shared/db/tables/users.ts";
import { withPinChange } from "@/shared/features/passages/passage-pin-layout.ts";

function changeWidgetPins<Widget extends string>(
  user: UserId,
  page: WidgetPage<Widget>,
  change: PinChange<Widget>,
): Promise<PinResult> {
  const { column, read } = page;
  return saveChange(
    { name: "changeWidgetPins", user, changed: read },
    async (tx): Promise<PinResult> => {
      const [row] = await tx
        .select({ pins: users[column] })
        .from(users)
        .where(eq(users.id, user))
        .for("no key update");
      const pins = widgetPins(page, row?.pins);
      const changed = withPinChange(pins, change);
      if (changed === pins) {
        return { kind: "unchanged" };
      }
      await tx
        .update(users)
        .set({ [column]: changed })
        .where(eq(users.id, user));
      return { kind: "saved" };
    },
  );
}

export { changeWidgetPins };
