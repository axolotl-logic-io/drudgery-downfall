import { z } from "zod";
import { FIGHT_MODES, type FightMode } from "@/shared/constants/fights.ts";

const FIGHT_MODE: z.ZodType<FightMode> = z.enum(FIGHT_MODES);

export { FIGHT_MODE };
