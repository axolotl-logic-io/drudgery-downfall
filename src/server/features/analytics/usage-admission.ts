import { eq } from "drizzle-orm";
import type { UserId } from "@/domain/shared/ids.ts";
import { countTrackingRequest } from "@/server/features/analytics/tracking-limits.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { users } from "@/server/shared/db/tables/users.ts";
import { printFailure } from "@/server/shared/errors/print-failure.ts";

type UsageAdmission = "recording" | "off" | "limited" | "unavailable";

async function isAnalyticsOn(user: UserId): Promise<boolean> {
  const [row] = await getDb()
    .select({ isOn: users.isAnalyticsOn })
    .from(users)
    .where(eq(users.id, user));
  return row?.isOn === true;
}

// A failure here is only printed. The browser drops what it sent.
async function admitUsage(
  user: UserId,
  headers: Headers,
  now: Date,
): Promise<UsageAdmission> {
  try {
    const answer = await countTrackingRequest("usage", user, headers, now);
    if (answer === "limited") {
      return "limited";
    }
    return (await isAnalyticsOn(user)) ? "recording" : "off";
  } catch (error) {
    printFailure("tracking-error", "unchecked", "admitUsage", error);
    return "unavailable";
  }
}

export { admitUsage };
