import { spawnSync } from "node:child_process";
import { globSync } from "node:fs";
import { expect, test } from "vitest";

const FOLDER = import.meta.dirname;

test.each(globSync("*.test.sh", { cwd: FOLDER }).sort())("%s", (file) => {
  const { status, stdout, stderr } = spawnSync("bash", [file], { cwd: FOLDER, encoding: "utf8" });
  expect(status, `${stdout}${stderr}`).toBe(0);
});
