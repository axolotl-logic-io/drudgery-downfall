// Node commands read their settings at the point of use. The environment can
// change while a test suite prepares its workers.
import { env } from "node:process";

const TCP_PORT = /^\d+$/u;
const MAX_TCP_PORT = 65_535;

const TEXT_SETTINGS = {
  systemRunId: "DRUDGERY_DOWNFALL_PLAYWRIGHT_RUN_ID",
  systemTestOrigin: "DRUDGERY_DOWNFALL_SYSTEM_TEST_ORIGIN",
  databaseUrl: "DATABASE_URL",
  emailTransport: "EMAIL_TRANSPORT",
  nodeExtraCaCerts: "NODE_EXTRA_CA_CERTS",
  playwrightSuite: "DRUDGERY_DOWNFALL_PLAYWRIGHT_SUITE",
  zoteroTestKey: "DRUDGERY_DOWNFALL_ZOTERO_TEST_KEY",
  zoteroTestCollection: "DRUDGERY_DOWNFALL_ZOTERO_TEST_COLLECTION",
  zoteroTestReference: "DRUDGERY_DOWNFALL_ZOTERO_TEST_REFERENCE",
  productionDatabaseIsolated: "PRODUCTION_DATABASE_ISOLATED",
  opsDir: "DRUDGERY_DOWNFALL_OPS_DIR",
  siteUrl: "DRUDGERY_DOWNFALL_URL",
} as const;

function processSetting(
  setting: keyof typeof TEXT_SETTINGS,
): string | undefined {
  const name = TEXT_SETTINGS[setting];
  const value: unknown = env[name];
  if (value === undefined || typeof value === "string") {
    return value;
  }
  throw new TypeError(`Expected ${name} to be text`);
}

function developmentPortSetting(): string | undefined {
  const { PORT } = env;
  if (PORT === undefined || PORT === "") {
    return undefined;
  }
  if (!TCP_PORT.test(PORT) || Number(PORT) > MAX_TCP_PORT) {
    throw new Error("PORT must be a decimal TCP port");
  }
  return PORT;
}

// Copy all OS settings when a child or a configuration reader needs to inherit
// them, including settings the command itself never reads.
function inheritedEnvironment(): NodeJS.ProcessEnv {
  return { ...env };
}

// Apply settings before the runner loads modules and launches workers.
function updateProcessEnvironment(settings: Record<string, string>): void {
  Object.assign(env, settings);
}

export {
  developmentPortSetting,
  inheritedEnvironment,
  processSetting,
  updateProcessEnvironment,
};
