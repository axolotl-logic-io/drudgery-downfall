// The smoke test command of the release and preview workflows:
// `mise run release:smoke -- <base url>`. The preview workflow runs this file
// with --without-database, because previews have no database. A protected
// preview needs VERCEL_AUTOMATION_BYPASS_SECRET in the environment. Prints each
// failed check and exits with status 1 if any failed. As the command's entry
// point, it is the one place here that prints to the terminal.
import { exit } from "node:process";
import { parseArgs } from "node:util";
import { readVercelBypassSecretIfSet } from "#src/server/shared/env.ts";
import { smokeChecks, withProtectionBypass } from "./smoke-checks.ts";

const {
  values,
  positionals: [baseUrl],
} = parseArgs({
  allowPositionals: true,
  options: { "without-database": { type: "boolean" } },
});
if (baseUrl === undefined) {
  console.error("Usage: mise run release:smoke -- <base url>");
  exit(2);
}

const failures: string[] = await smokeChecks(
  baseUrl,
  withProtectionBypass(fetch, readVercelBypassSecretIfSet()),
  values["without-database"] !== true,
);
for (const failure of failures) {
  console.error(`Smoke check failed: ${failure}`);
}
if (failures.length > 0) {
  exit(1);
}
console.log(`Every smoke check passed against ${baseUrl}.`);
// Exit once the result is printed, rather than when the event loop
// empties: a connection the site keeps open must not hold the workflow
// until its job times out.
exit(0);
