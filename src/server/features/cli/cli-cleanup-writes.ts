import { lt } from "drizzle-orm";
import { getDb } from "@/server/shared/db/client.ts";
import {
  deviceCodes,
  oauthAccessTokens,
  oauthRefreshTokens,
} from "@/server/shared/db/tables/oauth.ts";
import { withAppErrors } from "@/server/shared/errors/to-app-error.ts";
import { AppError } from "@/shared/app-error.ts";

// A replaced refresh token stays until it ends, because the site needs it to
// notice a second use. Errors are already logged when this answers "failed".
async function deleteEndedCliTokens(now: Date): Promise<"done" | "failed"> {
  try {
    await withAppErrors("deleteEndedCliTokens", async () => {
      const db = getDb();
      await db
        .delete(oauthAccessTokens)
        .where(lt(oauthAccessTokens.expiresAt, now));
      await db
        .delete(oauthRefreshTokens)
        .where(lt(oauthRefreshTokens.expiresAt, now));
      await db.delete(deviceCodes).where(lt(deviceCodes.expiresAt, now));
    });
    return "done";
  } catch (error) {
    if (error instanceof AppError) {
      return "failed";
    }
    throw error;
  }
}

export { deleteEndedCliTokens };
