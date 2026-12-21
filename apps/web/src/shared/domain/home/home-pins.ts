import { z } from "zod";
import {
  type PassagePin,
  PIN_EDGE,
} from "@/shared/domain/passages/passage-pin-layout.ts";

// Home's own widgets, which the user pins and arranges like a grimoire's
// passages: health and experience, Fight card, the passages scheduled today,
// and a grid of streaks for each cadence.
const HOME_WIDGET = z.enum([
  "vitals",
  "fight",
  "activities",
  "daily",
  "weekly",
  "monthly",
]);

type HomeWidget = z.infer<typeof HOME_WIDGET>;
type HomePin = PassagePin<HomeWidget>;

const HOME_PINS = z.array(
  z.object({ id: HOME_WIDGET, row: z.number().int().nullable() }),
);

// A pin or a move, as withPinChange applies it.
const HOME_PIN_CHANGE = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("pin"), id: HOME_WIDGET, pinned: z.boolean() }),
  z
    .object({
      kind: z.literal("move"),
      id: HOME_WIDGET,
      target: HOME_WIDGET.optional(),
      edge: PIN_EDGE.optional(),
    })
    .refine(({ target, edge }) => edge === undefined || target !== undefined),
]);

type HomePinChange = z.infer<typeof HOME_PIN_CHANGE>;

// The user's saved pins. Nothing is pinned until the user pins it.
function homePins(saved: unknown): readonly HomePin[] {
  return HOME_PINS.safeParse(saved).data ?? [];
}

export type { HomePin, HomePinChange, HomeWidget };
export { HOME_PIN_CHANGE, HOME_WIDGET, homePins };
