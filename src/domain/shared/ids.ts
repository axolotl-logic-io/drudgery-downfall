import { z } from "zod";

const USER_ID = z.guid().toLowerCase().brand<"UserId">();
const GRIMOIRE_ID = z.guid().toLowerCase().brand<"GrimoireId">();

type UserId = z.infer<typeof USER_ID>;

type GrimoireId = z.infer<typeof GRIMOIRE_ID>;

export type { GrimoireId, UserId };
export { GRIMOIRE_ID, USER_ID };
