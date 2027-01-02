import { findUserByEmail } from "#samples/users.ts";
import { seedDeveloperAccount } from "@/cli/drudgery-db/features/sign-in/developer-account.ts";
import { DEVELOPER_EMAIL } from "@/cli/drudgery-db/features/sign-in/sign-in-link-token.ts";
import { newSessionCookie } from "@/server/features/accounts/sessions.ts";
import { closeDb } from "@/server/shared/db/client.ts";

/** Makes an account with sample data, and returns a cookie that is signed in to it. */
async function sampleSessionCookie(databaseUrl: string): Promise<string> {
  await seedDeveloperAccount(databaseUrl);
  try {
    const user = await findUserByEmail(DEVELOPER_EMAIL);
    if (user === undefined) {
      throw new Error("The sample account was not saved");
    }
    const { name, value } = await newSessionCookie(user.id);
    return `${name}=${value}`;
  } finally {
    // An open connection would keep the preview from dropping its database.
    await closeDb();
  }
}

export { sampleSessionCookie };
