import { z } from "zod";
import { HOME_WIDGET } from "@/domain/features/home/home-pins.ts";
import { type SavedPin, savedPin } from "@/domain/features/pins/pin-layout.ts";
import { SKIRMISH_WIDGET } from "@/domain/features/skirmishes/skirmish-pins.ts";
import type { OwnRead } from "@/server/shared/db/read-cache.ts";

/** A page whose widgets each person pins for themselves. */
interface WidgetPage<Widget extends string> {
  readonly column: "homePins" | "skirmishPins";
  readonly read: OwnRead;
  readonly widget: z.ZodType<Widget>;
  /** What is pinned until the person changes it. */
  readonly initial: readonly SavedPin<Widget>[];
  /**
   * A removed widget that someone can still have pinned, and the one that does its work
   * now. The next change to someone's pins saves the new one. This can go once no
   * saved pin names the old one.
   */
  readonly replaced?: { readonly id: string; readonly by: Widget };
}

function widgetPage<Widget extends string>(page: WidgetPage<Widget>): WidgetPage<Widget> {
  return page;
}

const HOME_PAGE = widgetPage({
  column: "homePins",
  read: "home-pins",
  widget: HOME_WIDGET,
  initial: [{ id: "inbox", row: 0 }],
  replaced: { id: "recurring", by: "inbox" },
});

const SKIRMISH_PAGE = widgetPage({
  column: "skirmishPins",
  read: "skirmish-pins",
  widget: SKIRMISH_WIDGET,
  initial: [
    { id: "monster", row: 0 },
    { id: "tasks", row: 1 },
  ],
});

const SAVED_PINS = z.array(z.unknown());
const ANY_PIN = savedPin(z.string());

/** Gives the place of a removed widget to the one that replaced it, unless that has a place already. */
function withReplacement<Widget extends string>(
  pins: readonly unknown[],
  { replaced }: WidgetPage<Widget>,
): readonly unknown[] {
  if (replaced === undefined) {
    return pins;
  }
  const ids = pins.map((pin) => ANY_PIN.safeParse(pin).data?.id);
  if (ids.includes(replaced.by)) {
    return pins;
  }
  return pins.map((pin, place) => {
    const old = ids[place] === replaced.id ? ANY_PIN.safeParse(pin).data : undefined;
    return old === undefined ? pin : { ...old, id: replaced.by };
  });
}

function widgetPins<Widget extends string>(
  page: WidgetPage<Widget>,
  saved: unknown,
): readonly SavedPin<Widget>[] {
  const pins = SAVED_PINS.safeParse(saved).data;
  if (pins === undefined) {
    return page.initial;
  }
  const schema = savedPin(page.widget);
  return withReplacement(pins, page).flatMap((pin) => schema.safeParse(pin).data ?? []);
}

export type { WidgetPage };
export { HOME_PAGE, SKIRMISH_PAGE, widgetPins };
