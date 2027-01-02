import type { CDPSession, Page } from "@playwright/test";
import { eq } from "drizzle-orm";
import { sampleUser } from "#samples/users.ts";
import { fillSampleAccount } from "@/cli/drudgery-db/features/sign-in/sample/fill-sample-account.ts";
import type { User } from "@/domain/features/accounts/user.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { users } from "@/server/shared/db/tables/users.ts";
import { test as siteTest } from "./fixtures.ts";
import { noonZone } from "./noon-zone.ts";
import { recordPage } from "./page-recorder.ts";

const BITS_PER_BYTE = 8;
const KILOBIT = 1024;
const PHONE_LATENCY_MS = 150;
const PHONE_DOWN_KILOBITS = 1600;
const PHONE_UP_KILOBITS = 750;
const PHONE_CPU_SLOWDOWN = 4;

/** Slows a phone down to a mid-range one on a slow mobile connection. */
async function slowDown(session: CDPSession): Promise<void> {
  if (siteTest.info().project.name !== "phone") {
    return;
  }
  await session.send("Network.emulateNetworkConditions", {
    offline: false,
    latency: PHONE_LATENCY_MS,
    downloadThroughput: (PHONE_DOWN_KILOBITS * KILOBIT) / BITS_PER_BYTE,
    uploadThroughput: (PHONE_UP_KILOBITS * KILOBIT) / BITS_PER_BYTE,
  });
  await session.send("Emulation.setCPUThrottlingRate", { rate: PHONE_CPU_SLOWDOWN });
}

/** An account with weeks of history, as `drudgery-db sign-in-link` makes it. */
async function sampleAccount(): Promise<User> {
  const account = { ...(await sampleUser()), timeZone: noonZone() };
  await getDb().update(users).set({ timeZone: account.timeZone }).where(eq(users.id, account.id));
  await fillSampleAccount(account);
  return account;
}

async function saveMetrics(metrics: Readonly<Record<string, number>>): Promise<void> {
  await siteTest.info().attach("metrics", {
    body: JSON.stringify(metrics),
    contentType: "application/json",
  });
}

const test = siteTest.extend<{ recordedPage: Page }>({
  recordedPage: async ({ page }, use) => {
    await page.addInitScript(recordPage);
    await use(page);
  },
});

export { sampleAccount, saveMetrics, slowDown, test };
