import { type UserAction, userAction } from "@/actions/shared/user-action.ts";
import { type PinChange, pinChange } from "@/domain/features/passages/passage-pin-layout.ts";
import { changeWidgetPins } from "@/server/features/pins/widget-pin-writes.ts";
import type { WidgetPage } from "@/server/features/pins/widget-pins.ts";

/** Makes the action that changes which widgets a page pins, and in what order. */
function widgetPinAction<Widget extends string>(
  page: WidgetPage<Widget>,
  place: "home" | "skirmish",
): UserAction<PinChange<Widget>> {
  return userAction(
    { name: `${place}.move-pin`, schema: pinChange(page.widget), failed: `${place}.pinFailed` },
    async ({ t, user, record, refuse }, change) => {
      if (change.kind === "pin") {
        record.named(change.pinned ? `${place}.pin` : `${place}.unpin`);
      }
      if ((await changeWidgetPins(user.id, page, change)).kind === "missing") {
        return refuse("missing", t(`${place}.pinFailed`));
      }
      return { kind: "saved" };
    },
  );
}

export { widgetPinAction };
