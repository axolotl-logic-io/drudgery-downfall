import process from "node:process";
import { fakeZoteroClientEnvironment } from "#tests/shared/zotero/fake-zotero-client.mts";
import { localDatabase } from "../../src/cli/drudgery-db/shared/database-names.mts";
import {
  processSetting,
  updateProcessEnvironment,
} from "../../src/cli/shared/node-environment.mts";

type Suite = "server" | "playwright";
type SuiteEnvironment = Record<
  | "APP_ORIGIN"
  | "DATABASE_URL"
  | "EMAIL_TRANSPORT"
  | "EMAIL_OUTBOX_DIR"
  | "SESSION_SECRET"
  | "TRUST_FORWARDED_FOR"
  | "VERCEL",
  string
>;

const TEST_SESSION_SECRET = "test-only-session-secret-not-for-any-real-site";

function suiteEnvironment(
  suite: Suite,
  root: string,
  runId: string = crypto.randomUUID(),
): SuiteEnvironment {
  return {
    APP_ORIGIN: "http://localhost:3494",
    DATABASE_URL: localDatabase(suite, root).url,
    EMAIL_TRANSPORT: "outbox",
    EMAIL_OUTBOX_DIR: `test-email-outbox/${suite}/${runId}`,
    SESSION_SECRET: TEST_SESSION_SECRET,
    TRUST_FORWARDED_FOR: "1",
    VERCEL: "",
    ...fakeZoteroClientEnvironment(),
  };
}

function applySuiteEnvironment(suite: Suite, root: string, runId: string): void {
  updateProcessEnvironment(suiteEnvironment(suite, root, runId));
}

function playwrightRunId(): string {
  const inherited = processSetting("runId");
  if (process.send !== undefined && inherited?.startsWith(`${process.ppid}-`)) {
    return inherited;
  }
  const id = `${process.pid}-${crypto.randomUUID()}`;
  updateProcessEnvironment({ DRUDGERY_DOWNFALL_PLAYWRIGHT_RUN_ID: id });
  return id;
}

function playwrightSiteOrigin(): string | undefined {
  const origin = processSetting("playwrightOrigin");
  return origin;
}

function playwrightCertificatePath(): string {
  const certificatePath = processSetting("nodeExtraCaCerts");
  if (certificatePath === undefined) {
    throw new Error("The run needs the site's certificate");
  }
  return certificatePath;
}

function checkSuiteEnvironment(root: string): void {
  const databaseUrl = processSetting("databaseUrl");
  const emailTransport = processSetting("emailTransport");
  const suites: readonly Suite[] = ["server", "playwright"];
  const isSuiteDatabase = suites.some((suite) => localDatabase(suite, root).url === databaseUrl);
  if (!isSuiteDatabase || emailTransport !== "outbox") {
    throw new Error(
      "These tests run only with their suite's settings: run them through npx vitest run --project server or npx playwright test.",
    );
  }
}

export {
  applySuiteEnvironment,
  checkSuiteEnvironment,
  playwrightCertificatePath,
  playwrightRunId,
  playwrightSiteOrigin,
  suiteEnvironment,
};
