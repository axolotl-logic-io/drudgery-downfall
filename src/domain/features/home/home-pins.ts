import { z } from "zod";
import type { PassagePin } from "@/domain/features/passages/passage-pin-layout.ts";

const HOME_WIDGET = z.enum(["vitals", "fight", "goals", "recurring", "consistency", "inbox"]);

type HomeWidget = z.infer<typeof HOME_WIDGET>;
type HomePin = PassagePin<HomeWidget>;

export type { HomePin, HomeWidget };
export { HOME_WIDGET };
