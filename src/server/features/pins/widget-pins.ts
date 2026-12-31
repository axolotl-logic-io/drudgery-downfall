import { z } from "zod";
import { HOME_WIDGET } from "@/domain/features/home/home-pins.ts";
import { type PassagePin, savedPin } from "@/domain/features/passages/passage-pin-layout.ts";
import { SKIRMISH_WIDGET } from "@/domain/features/skirmishes/skirmish-pins.ts";
import type { OwnRead } from "@/server/shared/db/read-cache.ts";

/** A page whose widgets each person pins for themselves. */
interface WidgetPage<Widget extends string> {
  readonly column: "homePins" | "skirmishPins";
  readonly read: OwnRead;
  readonly widget: z.ZodType<Widget>;
  /** What is pinned until the person changes it. */
  readonly initial: readonly PassagePin<Widget>[];
}

function widgetPage<Widget extends string>(page: WidgetPage<Widget>): WidgetPage<Widget> {
  return page;
}

const HOME_PAGE = widgetPage({
  column: "homePins",
  read: "home-pins",
  widget: HOME_WIDGET,
  initial: [],
});

const SKIRMISH_PAGE = widgetPage({
  column: "skirmishPins",
  read: "skirmish-pins",
  widget: SKIRMISH_WIDGET,
  initial: [
    { id: "monster", row: 0 },
    { id: "tasks", row: 0 },
    { id: "fighters", row: 1 },
    { id: "log", row: 1 },
  ],
});

const SAVED_PINS = z.array(z.unknown());

function widgetPins<Widget extends string>(
  { widget, initial }: WidgetPage<Widget>,
  saved: unknown,
): readonly PassagePin<Widget>[] {
  const pins = SAVED_PINS.safeParse(saved).data;
  if (pins === undefined) {
    return initial;
  }
  const schema = savedPin(widget);
  return pins.flatMap((pin) => schema.safeParse(pin).data ?? []);
}

export type { WidgetPage };
export { HOME_PAGE, SKIRMISH_PAGE, widgetPins };
