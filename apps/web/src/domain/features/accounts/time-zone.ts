// A user's time zone: an IANA name, such as Europe/Paris. Their grimoires' days
// start at midnight there (src/server/shared/db/grimoire-today.ts). The site
// saves a name only when Postgres also knows it (saveTimeZone), since every
// grimoire read converts the time with it.
import { z } from "zod";
import { TIME_ZONE_MAX } from "@/constants/features/accounts/accounts.ts";

function isTimeZone(name: string): boolean {
  try {
    new Intl.DateTimeFormat("en", { timeZone: name }).format(0);
    return true;
  } catch {
    return false;
  }
}

const TIME_ZONE = z.string().min(1).max(TIME_ZONE_MAX).refine(isTimeZone);

type TimeZone = z.infer<typeof TIME_ZONE>;

export type { TimeZone };
export { TIME_ZONE };
