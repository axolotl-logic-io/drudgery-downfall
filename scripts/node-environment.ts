import { env } from "node:process";

const TCP_PORT = /^\d+$/u;
const MAX_TCP_PORT = 65_535;

const TEXT_SETTINGS = {
  runId: "DRUDGERY_DOWNFALL_PLAYWRIGHT_RUN_ID",
  playwrightOrigin: "DRUDGERY_DOWNFALL_PLAYWRIGHT_ORIGIN",
  databaseUrl: "DATABASE_URL",
  emailTransport: "EMAIL_TRANSPORT",
  nodeExtraCaCerts: "NODE_EXTRA_CA_CERTS",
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

function inheritedEnvironment(): NodeJS.ProcessEnv {
  return { ...env };
}

function updateProcessEnvironment(settings: Record<string, string>): void {
  Object.assign(env, settings);
}

export {
  developmentPortSetting,
  inheritedEnvironment,
  processSetting,
  updateProcessEnvironment,
};
