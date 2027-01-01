import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { parseEnv } from "node:util";

// The files that next dev reads. A later one wins.
const SETTINGS_FILES = [".env", ".env.development", ".env.local", ".env.development.local"];

function localSettings(root: string): NodeJS.Dict<string> {
  let settings: NodeJS.Dict<string> = {};
  for (const name of SETTINGS_FILES) {
    const file = join(root, name);
    if (existsSync(file)) {
      try {
        settings = { ...settings, ...parseEnv(readFileSync(file, "utf8")) };
      } catch (error) {
        throw new Error(
          "Cannot read development configuration; check file permissions and syntax.",
          { cause: error },
        );
      }
    }
  }
  return settings;
}

export { localSettings };
