import { z } from "zod";
import type { SavedPin } from "@/domain/features/pins/pin-layout.ts";

const HOME_WIDGET = z.enum(["vitals", "fight", "goals", "recurring", "consistency", "inbox"]);

type HomeWidget = z.infer<typeof HOME_WIDGET>;
type HomePin = SavedPin<HomeWidget>;

export type { HomePin, HomeWidget };
export { HOME_WIDGET };
