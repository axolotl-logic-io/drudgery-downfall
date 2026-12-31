import { randomBytes } from "node:crypto";
import { appendFileSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { parseEnv } from "node:util";

const SESSION_SECRET_BYTES = 32;
const DEFAULTS: Readonly<Record<string, string>> = {
  EMAIL_TRANSPORT: "outbox",
  EMAIL_OUTBOX_DIR: "test-results/dev-email-outbox",
  EMAIL_FROM_ADDRESS: "vellum@example.test",
};

function localSettings(root: string, overrides: NodeJS.ProcessEnv): NodeJS.Dict<string> {
  let settings: NodeJS.Dict<string> = {};
  for (const name of [".env", ".env.development", ".env.local", ".env.development.local"]) {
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
  for (const name of [...Object.keys(DEFAULTS), "SESSION_SECRET"]) {
    const value = overrides[name];
    if (value !== undefined) {
      settings[name] = value;
    }
  }
  return settings;
}

function prepareEnvironment(root: string, overrides: NodeJS.ProcessEnv): void {
  const settings = localSettings(root, overrides);
  const additions: string[] = [];
  for (const [name, value] of Object.entries(DEFAULTS)) {
    if (!settings[name]) {
      additions.push(`${name}=${value}`);
    }
  }
  const { SESSION_SECRET } = settings;
  if (!SESSION_SECRET) {
    const secret = randomBytes(SESSION_SECRET_BYTES).toString("base64");
    additions.push(`SESSION_SECRET=${secret}`);
  }
  if (additions.length === 0) {
    return;
  }
  let file = join(root, ".env.local");
  const developmentFile = join(root, ".env.development.local");
  if (existsSync(developmentFile)) {
    file = developmentFile;
  }
  const content = `\n# Local development defaults added by npx drudgery-db setup.\n${additions.join("\n")}\n`;
  if (existsSync(file)) {
    appendFileSync(file, content);
  } else {
    writeFileSync(file, content, { flag: "wx", mode: 0o600 });
  }
}

function configurationProblems(settings: NodeJS.Dict<string>): string[] {
  const problems: string[] = [];
  const { SESSION_SECRET, EMAIL_TRANSPORT, EMAIL_OUTBOX_DIR } = settings;
  if (!SESSION_SECRET) {
    problems.push("Set SESSION_SECRET in .env.local; see .env.example.");
  }
  if (EMAIL_TRANSPORT !== "outbox" || !EMAIL_OUTBOX_DIR) {
    problems.push(
      "Set EMAIL_TRANSPORT=outbox and EMAIL_OUTBOX_DIR in .env.local for local sign-in without email credentials.",
    );
  }
  return problems;
}

export { configurationProblems, localSettings, prepareEnvironment };
