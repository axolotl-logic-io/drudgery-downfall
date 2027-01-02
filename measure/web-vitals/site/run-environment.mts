import process from "node:process";
import { measureDatabase } from "../../../src/cli/drudgery-db/shared/database-names.mts";
import {
  processSetting,
  updateProcessEnvironment,
} from "../../../src/cli/shared/node-environment.mts";

type RunEnvironment = Record<
  | "APP_ORIGIN"
  | "DATABASE_URL"
  | "EMAIL_TRANSPORT"
  | "EMAIL_OUTBOX_DIR"
  | "SESSION_SECRET"
  | "TRUST_FORWARDED_FOR"
  | "VERCEL",
  string
>;

const SESSION_SECRET = "measure-only-session-secret-not-for-any-real-site";

function runEnvironment(root: string, runId: string = crypto.randomUUID()): RunEnvironment {
  return {
    APP_ORIGIN: "http://localhost:3494",
    DATABASE_URL: measureDatabase(root).url,
    EMAIL_TRANSPORT: "outbox",
    EMAIL_OUTBOX_DIR: `measure-output/${runId}/outbox`,
    SESSION_SECRET,
    TRUST_FORWARDED_FOR: "1",
    VERCEL: "",
  };
}

function applyRunEnvironment(root: string, runId: string): void {
  updateProcessEnvironment(runEnvironment(root, runId));
}

function currentRunId(): string {
  const inherited = processSetting("runId");
  if (process.send !== undefined && inherited?.startsWith(`${process.ppid}-`)) {
    return inherited;
  }
  const id = `${process.pid}-${crypto.randomUUID()}`;
  updateProcessEnvironment({ DRUDGERY_DOWNFALL_MEASURE_RUN_ID: id });
  return id;
}

function measuredOrigin(): string | undefined {
  const origin = processSetting("measuredOrigin");
  return origin;
}

function siteCertificatePath(): string {
  const certificatePath = processSetting("nodeExtraCaCerts");
  if (certificatePath === undefined) {
    throw new Error("The run needs the site's certificate");
  }
  return certificatePath;
}

export { applyRunEnvironment, currentRunId, measuredOrigin, siteCertificatePath };
