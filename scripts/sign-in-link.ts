import process from "node:process";
import { developmentDatabase } from "#scripts/db/database-names.mts";
import { devOrigin } from "#scripts/development/dev-address.ts";
import { seedDeveloperAccount } from "#scripts/development/developer-account.ts";
import { DEVELOPER_EMAIL } from "#scripts/development/environment.ts";
import { createSignInLink } from "#scripts/development/sign-in-link.ts";
import { linkEmail } from "#scripts/development/sign-in-link-token.ts";
import { reportFailure, reportUsage } from "#scripts/development/steps.ts";
import { ROOT } from "#scripts/repository-root.mts";
import { processSetting } from "./node-environment.mts";

async function signInLink(address?: string): Promise<URL> {
  const email = linkEmail(address);
  const siteUrl = processSetting("siteUrl") ?? (await devOrigin());
  const { url } = developmentDatabase(ROOT);
  if (
    email === DEVELOPER_EMAIL &&
    (await seedDeveloperAccount(url)) === "seeded"
  ) {
    // Standard output holds only the link.
    console.error(`Made ${email} with sample data.`);
  }
  return await createSignInLink(url, siteUrl, email);
}

const args = process.argv.slice(2);
if (args.length > 1) {
  reportUsage("mise run sign-in-link [EMAIL]");
} else {
  await signInLink(args[0])
    .then((link) => {
      console.log(link.href);
    })
    .catch(reportFailure);
}
