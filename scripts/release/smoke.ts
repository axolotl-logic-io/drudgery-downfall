import { exit } from "node:process";
import { parseArgs } from "node:util";
import { reportUsage } from "#scripts/development/steps.ts";
import { readVercelBypassSecretIfSet } from "@/server/shared/env.ts";
import { smokeChecks, withProtectionBypass } from "./smoke-checks.ts";

const {
  values,
  positionals: [baseUrl],
} = parseArgs({
  allowPositionals: true,
  options: { "without-database": { type: "boolean" } },
});
if (baseUrl === undefined) {
  reportUsage("mise run release:smoke -- <base url>");
} else {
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
  exit(0);
}
