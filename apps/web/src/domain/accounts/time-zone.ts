// A user's time zone: an IANA name, such as Europe/Paris. Their quests'
// days start at midnight there (src/server/infrastructure/db/grimoire-today.ts). The site saves a
// name only when Postgres also knows it (saveTimeZone), since every quest
// read converts the time with it.
import { z } from "zod";

const TIME_ZONE_MAX_LENGTH = 64;

function isTimeZone(name: string): boolean {
  try {
    new Intl.DateTimeFormat("en", { timeZone: name }).format(0);
    return true;
  } catch {
    return false;
  }
}

const TIME_ZONE = z
  .string()
  .min(1)
  .max(TIME_ZONE_MAX_LENGTH)
  .refine(isTimeZone);

type TimeZone = z.infer<typeof TIME_ZONE>;

export type { TimeZone };
export { TIME_ZONE };
