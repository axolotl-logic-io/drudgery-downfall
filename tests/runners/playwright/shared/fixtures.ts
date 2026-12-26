import {
  type Browser,
  type BrowserContext,
  type BrowserContextOptions,
  test as base,
  expect,
  type LaunchOptions,
  type Page,
  type TestInfo,
  type WorkerInfo,
} from "@playwright/test";
import { eq, sql } from "drizzle-orm";
import { chromiumCertificateArgument } from "#scripts/test-env/chromium-certificate.ts";
import { playwrightRunId } from "#scripts/test-env/suite-environment.mts";
import { testRequestHeaders } from "#scripts/test-env/test-http.mts";
import { EVERY_HOME_PIN } from "#tests/shared/home-pins-samples.ts";
import {
  type TestData as AccountData,
  testData,
} from "#tests/shared/test-database/data-test-kit.ts";
import { endRateLimitWindowsFor } from "#tests/shared/test-database/rate-limit-test-kit.ts";
import {
  deleteTestUsers,
  testUser,
} from "#tests/shared/test-database/user-test-kit.ts";
import type { User } from "@/domain/features/accounts/user.ts";
import { normalizeEmail } from "@/server/features/accounts/email.ts";
import { type Database, getDb } from "@/server/shared/db/client.ts";
import { verifications } from "@/server/shared/db/tables/sessions.ts";
import { users } from "@/server/shared/db/tables/users.ts";
import { noonZone } from "./noon-zone-test-kit.ts";
import { watchPageProblems } from "./page-problems-test-kit.ts";
import { expectPhoneWidth } from "./phone-width-test-kit.ts";

interface TestData extends AccountData {
  readonly account: User;
}

type DeviceOptions = Omit<BrowserContextOptions, "extraHTTPHeaders">;

type NewDevice = (options?: DeviceOptions) => Promise<BrowserContext>;

type HoldRequests = (
  match: Parameters<Page["route"]>[0],
) => Promise<() => void>;

interface Fixtures {
  readonly account: User;
  readonly testData: TestData;
  readonly otherAccount: User;
  readonly clientAddress: string;
  readonly newAddress: string;
  readonly newDevice: NewDevice;
  readonly holdRequests: HoldRequests;
}

interface AutoFixtures {
  readonly pageProblems: readonly string[];
  readonly phoneWidth: undefined;
}

interface WorkerFixtures {
  readonly database: Database;
  readonly nextClientAddress: () => string;
}

const HEXADECIMAL = 16;

async function useClientAddresses(
  { database: _database }: { database: Database },
  use: (nextClientAddress: () => string) => Promise<void>,
  { workerIndex }: WorkerInfo,
): Promise<void> {
  const worker = workerIndex.toString(HEXADECIMAL);
  let addresses = 0;
  await use(() => {
    addresses += 1;
    return `2001:db8:${worker}:${addresses.toString(HEXADECIMAL)}::1`;
  });
}

async function useAccount(
  { database }: { database: Database },
  use: (account: User) => Promise<void>,
): Promise<void> {
  const account = { ...(await testUser()), timeZone: noonZone() };
  await database
    .update(users)
    .set({ homePins: EVERY_HOME_PIN, timeZone: account.timeZone })
    .where(eq(users.id, account.id));
  await use(account);
  await deleteTestUsers();
}

async function useTestData(
  { account }: { account: User },
  use: (testData: TestData) => Promise<void>,
): Promise<void> {
  await use({ account, ...testData(account) });
}

function testClientHeaders(clientAddress: string): Record<string, string> {
  return {
    ...testRequestHeaders(playwrightRunId()),
    "x-forwarded-for": clientAddress,
  };
}

async function useUniqueClientAddress(
  {
    context,
    clientAddress,
  }: { context: BrowserContext; clientAddress: string },
  use: (context: BrowserContext) => Promise<void>,
): Promise<void> {
  await context.setExtraHTTPHeaders(testClientHeaders(clientAddress));
  await use(context);
}

async function useClientAddress(
  { nextClientAddress }: Pick<WorkerFixtures, "nextClientAddress">,
  use: (clientAddress: string) => Promise<void>,
): Promise<void> {
  const clientAddress = nextClientAddress();
  await use(clientAddress);
  await endRateLimitWindowsFor({ clientKey: clientAddress });
}

async function useNewAddress(
  { database }: { database: Database },
  use: (address: string) => Promise<void>,
): Promise<void> {
  const address = normalizeEmail(
    `playwright-new-${crypto.randomUUID()}@example.test`,
  );
  await use(address);
  await database
    .delete(verifications)
    .where(eq(sql`(${verifications.value})::jsonb ->> 'email'`, address));
  await database.delete(users).where(eq(users.email, address));
  await endRateLimitWindowsFor({ address });
}

function hasPassed({ status, expectedStatus }: TestInfo): boolean {
  return status === expectedStatus;
}

async function useNewDevice(
  {
    browser,
    nextClientAddress,
  }: { browser: Browser; nextClientAddress: () => string },
  use: (newDevice: NewDevice) => Promise<void>,
  testInfo: TestInfo,
): Promise<void> {
  const devices: BrowserContext[] = [];
  const scripted = new WeakSet<BrowserContext>();
  const clientAddresses: string[] = [];
  const problems: (readonly string[])[] = [];
  await use(async (options) => {
    const clientAddress = nextClientAddress();
    clientAddresses.push(clientAddress);
    const device = await browser.newContext(options);
    devices.push(device);
    if (options?.javaScriptEnabled !== false) {
      scripted.add(device);
    }
    problems.push(await watchPageProblems(device));
    await device.setExtraHTTPHeaders(testClientHeaders(clientAddress));
    return device;
  });
  if (hasPassed(testInfo)) {
    await Promise.all(
      devices.map((device) =>
        expectPhoneWidth(device, { hasScripts: scripted.has(device) }),
      ),
    );
  }
  await Promise.all(devices.map((device) => device.close()));
  await Promise.all(
    clientAddresses.map((clientKey) => endRateLimitWindowsFor({ clientKey })),
  );
  expect(
    problems.flat(),
    "errors the other browsers' pages logged or threw",
  ).toStrictEqual([]);
}

async function useRequestHolds(
  { page }: { page: Page },
  use: (holdRequests: HoldRequests) => Promise<void>,
): Promise<void> {
  const releases: (() => void)[] = [];
  try {
    await use(async (match): Promise<() => void> => {
      const released = Promise.withResolvers<void>();
      releases.push(released.resolve);
      await page.route(match, async (route) => {
        await released.promise;
        await route.fallback();
      });
      return released.resolve;
    });
  } finally {
    for (const release of releases) {
      release();
    }
    await page.unrouteAll({ behavior: "wait" });
  }
}

async function usePageProblems(
  { context }: { context: BrowserContext },
  use: (problems: readonly string[]) => Promise<void>,
): Promise<void> {
  const problems = await watchPageProblems(context);
  await use(problems);
  expect(problems, "errors the pages logged or threw").toStrictEqual([]);
}

async function usePhoneWidth(
  { context }: { context: BrowserContext },
  use: (value: undefined) => Promise<void>,
  testInfo: TestInfo,
): Promise<void> {
  await use(undefined);
  if (hasPassed(testInfo)) {
    await expectPhoneWidth(context, { hasScripts: true });
  }
}

async function useBrowserLaunchOptions(
  { launchOptions }: { launchOptions: LaunchOptions },
  use: (options: LaunchOptions) => Promise<void>,
): Promise<void> {
  await use({
    ...launchOptions,
    args: [...(launchOptions.args ?? []), await chromiumCertificateArgument()],
  });
}

const test = base.extend<Fixtures & AutoFixtures, WorkerFixtures>({
  launchOptions: [useBrowserLaunchOptions, { scope: "worker" }],
  pageProblems: [usePageProblems, { auto: true }],
  phoneWidth: [usePhoneWidth, { auto: true }],
  database: [getDb(), { scope: "worker" }],
  nextClientAddress: [useClientAddresses, { scope: "worker" }],
  clientAddress: useClientAddress,
  newAddress: useNewAddress,
  newDevice: useNewDevice,
  holdRequests: useRequestHolds,
  context: useUniqueClientAddress,
  account: useAccount,
  testData: useTestData,
  otherAccount: useAccount,
});

export type { NewDevice };
export { test, testClientHeaders };
