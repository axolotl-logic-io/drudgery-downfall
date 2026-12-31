import type { CommandAnswer } from "@/cli/base/command.ts";
import { printNote } from "@/cli/base/output.ts";
import { ROOT } from "@/cli/base/repository-root.mts";
import { migrateDevelopmentDatabase } from "@/cli/drudgery-db/features/databases/migrate.ts";
import { developmentDatabase } from "@/cli/drudgery-db/shared/database-names.mts";
import { processSetting } from "@/cli/shared/node-environment.mts";
import { createSignInLink } from "./create-sign-in-link.ts";
import { devOrigin } from "./dev-address.ts";
import { DEVELOPER_EMAIL, linkEmail } from "./sign-in-link-token.ts";

/** Makes the account if it's missing, and prints a link that signs in to it. */
async function signInLink(address: string | undefined): Promise<CommandAnswer> {
  const email = linkEmail(address);
  const { text } = await migrateDevelopmentDatabase();
  printNote(text);
  const siteUrl = processSetting("siteUrl") ?? (await devOrigin());
  const { url } = developmentDatabase(ROOT);
  if (email === DEVELOPER_EMAIL) {
    // Only this needs the sample data, which loads much of the site.
    const { seedDeveloperAccount } = await import("./developer-account.ts");
    if ((await seedDeveloperAccount(url)) === "seeded") {
      printNote(`Made ${email} with sample data.`);
    }
  }
  const { href } = await createSignInLink(url, siteUrl, email);
  return { text: href, data: { email, url: href } };
}

export { signInLink };
