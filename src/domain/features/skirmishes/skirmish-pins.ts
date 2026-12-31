import { z } from "zod";
import type { PassagePin } from "@/domain/features/passages/passage-pin-layout.ts";

const SKIRMISH_WIDGET = z.enum(["monster", "tasks", "fighters", "log", "vitals", "invite", "host"]);

type SkirmishWidget = z.infer<typeof SKIRMISH_WIDGET>;
type SkirmishPin = PassagePin<SkirmishWidget>;

export type { SkirmishPin, SkirmishWidget };
export { SKIRMISH_WIDGET };
