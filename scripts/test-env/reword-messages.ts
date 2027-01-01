#!/usr/bin/env -S node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON
import { spawnSync } from "node:child_process";
import { writeFile } from "node:fs/promises";
import path from "node:path";
import process from "node:process";
import messages from "#messages/en.json" with { type: "json" };
import { rewordMessages } from "#scripts/test-env/reworded-messages.ts";
import { ROOT } from "../../src/cli/base/repository-root.mts";

const MESSAGES = "messages/en.json";

// Getting the original text back throws away changes that aren't committed.
const { status } = spawnSync("git", ["diff", "--quiet", "HEAD", "--", MESSAGES], {
  cwd: ROOT,
  stdio: "inherit",
});
if (status === 0) {
  await writeFile(
    path.join(ROOT, MESSAGES),
    `${JSON.stringify(rewordMessages(messages), null, 2)}\n`,
  );
} else {
  console.error(`Commit your changes to ${MESSAGES} first.`);
  process.exitCode = 1;
}
