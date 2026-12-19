import { z } from "zod";

const GRIMOIRE_STATUSES = ["active", "deleted"] as const;
const GRIMOIRE_STATUS = z.enum(GRIMOIRE_STATUSES);

type GrimoireStatus = z.infer<typeof GRIMOIRE_STATUS>;

export type { GrimoireStatus };
export { GRIMOIRE_STATUS, GRIMOIRE_STATUSES };
