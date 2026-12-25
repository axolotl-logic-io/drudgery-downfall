// `mise run sign-in-link [EMAIL]`: prints a sign-in link to the development
// site for EMAIL, or the developer account, making the account if it's
// missing. The link points at the running development server's port. The
// task migrates the development database first.

import process from "node:process";
import { developmentDatabase } from "#scripts/db/database-names.ts";
import { devOrigin } from "#scripts/development/dev-address.ts";
import { createSignInLink } from "#scripts/development/sign-in-link.ts";
import { linkEmail } from "#scripts/development/sign-in-link-token.ts";
import { reportFailure, reportUsage } from "#scripts/development/steps.ts";
import { ROOT } from "#scripts/repository-root.mts";
import { processSetting } from "./node-environment.ts";

async function signInLink(address?: string): Promise<URL> {
  const email = linkEmail(address);
  const siteUrl = processSetting("siteUrl") ?? (await devOrigin());
  return await createSignInLink(developmentDatabase(ROOT).url, siteUrl, email);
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
