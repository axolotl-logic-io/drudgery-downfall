import { z } from "zod";
import type {
  PassagePin,
  PinChange,
} from "@/domain/features/passages/passage-pin-layout.ts";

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
type HomePinChange = PinChange<HomeWidget>;

const HOME_PINS = z.array(
  z.object({ id: HOME_WIDGET, row: z.number().int().nullable() }),
);

export type { HomePin, HomePinChange, HomeWidget };
export { HOME_PINS, HOME_WIDGET };
