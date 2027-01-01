import { z } from "zod";
import type { SavedPin } from "@/domain/features/pins/pin-layout.ts";

const SKIRMISH_WIDGET = z.enum(["monster", "tasks", "fighters", "log", "vitals", "invite", "host"]);

type SkirmishWidget = z.infer<typeof SKIRMISH_WIDGET>;
type SkirmishPin = SavedPin<SkirmishWidget>;

export type { SkirmishPin, SkirmishWidget };
export { SKIRMISH_WIDGET };
