import { z } from "zod";
import type {
  PassagePin,
  PinChange,
} from "@/domain/features/passages/passage-pin-layout.ts";

const HOME_WIDGET = z.enum([
  "vitals",
  "fight",
  "recurring",
  "consistency",
  "inbox",
]);

type HomeWidget = z.infer<typeof HOME_WIDGET>;
type HomePin = PassagePin<HomeWidget>;
type HomePinChange = PinChange<HomeWidget>;

const HOME_PIN = z.object({
  id: HOME_WIDGET,
  row: z.number().int().nullable(),
});

export type { HomePin, HomePinChange, HomeWidget };
export { HOME_PIN, HOME_WIDGET };
