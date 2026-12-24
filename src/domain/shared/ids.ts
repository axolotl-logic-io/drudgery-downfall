// Domain ids, typed so a grimoire id cannot be passed where a user id is
// expected. Both are Postgres UUIDs. They come only from these schemas and from
// our own uuid columns, so each is always a canonical lowercase UUID string.
import { z } from "zod";

// A guid is 8-4-4-4-12 hex digits in any case, with nothing around them, of any
// version and variant, as Postgres accepts.
const USER_ID = z.guid().toLowerCase().brand<"UserId">();
const GRIMOIRE_ID = z.guid().toLowerCase().brand<"GrimoireId">();

// A user's id, as USER_ID parses it.
type UserId = z.infer<typeof USER_ID>;

// A grimoire's id, as GRIMOIRE_ID parses it.
type GrimoireId = z.infer<typeof GRIMOIRE_ID>;

export type { GrimoireId, UserId };
export { GRIMOIRE_ID, USER_ID };
