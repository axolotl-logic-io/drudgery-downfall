import { z } from "zod";
import { GRIMOIRE_STATUSES } from "@/constants/features/grimoires/grimoires.ts";

const GRIMOIRE_STATUS = z.enum(GRIMOIRE_STATUSES);

type GrimoireStatus = z.infer<typeof GRIMOIRE_STATUS>;

export type { GrimoireStatus };
export { GRIMOIRE_STATUS };
