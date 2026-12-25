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
import { playwrightRunId } from "#scripts/test-env/suite-environment.ts";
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

// Makes one account's grimoires and tasks through the app's writes, and names
// the account.
interface TestData extends AccountData {
  readonly account: User;
}

// The settings of another browser. Its x-forwarded-for header is its own
// client address, so it takes no other headers.
type DeviceOptions = Omit<BrowserContextOptions, "extraHTTPHeaders">;

// Opens another browser.
type NewDevice = (options?: DeviceOptions) => Promise<BrowserContext>;

// Holds matching requests, and answers how to release them.
type HoldRequests = (
  match: Parameters<Page["route"]>[0],
) => Promise<() => void>;

interface Fixtures {
  // The test's account, which logIn signs in as.
  readonly account: User;
  // The account's grimoires.
  readonly testData: TestData;
  // A second account, for tests of more than one account.
  readonly otherAccount: User;
  // The client address the test's browser sends, in x-forwarded-for.
  readonly clientAddress: string;
  // An email address no account has yet, for signing up through the site.
  readonly newAddress: string;
  // Opens another browser, with its own client address.
  readonly newDevice: NewDevice;
  readonly holdRequests: HoldRequests;
}

interface AutoFixtures {
  // The errors the test's pages logged or threw, which must be none.
  readonly pageProblems: readonly string[];
  // Checks the pages the test leaves open at a phone's width.
  readonly phoneWidth: undefined;
}

interface WorkerFixtures {
  // The run's test database, which DATABASE_URL names.
  readonly database: Database;
  readonly nextClientAddress: () => string;
}

const HEXADECIMAL = 16;

// Each worker allocates addresses from IPv6's documentation range. A client
// is counted by the first half of its address, so each address has its own.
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

// A new account, under an address no other test uses, deleted with its
// grimoires and rate-limit rows when the test ends, together with any other
// account the test made. It starts with every Home widget pinned, so tests that
// use Home's sections find them there, and in a time zone where it is noon.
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

// The run's own header travels with every request, including from a
// browser the test opens itself.
function testClientHeaders(clientAddress: string): Record<string, string> {
  return {
    ...testRequestHeaders(playwrightRunId()),
    "x-forwarded-for": clientAddress,
  };
}

// Gives the test's browser its own client address.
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

// A client address of the test's own, whose rate-limit rows are deleted when
// the test ends.
async function useClientAddress(
  { nextClientAddress }: Pick<WorkerFixtures, "nextClientAddress">,
  use: (clientAddress: string) => Promise<void>,
): Promise<void> {
  const clientAddress = nextClientAddress();
  await use(clientAddress);
  await endRateLimitWindowsFor({ clientKey: clientAddress });
}

// An address no account has, whose account, if the site makes one, and
// rate-limit rows are deleted when the test ends.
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

// Opens browsers that share nothing with the test's, each with a client
// address of its own. When the test ends, whether it passed or not, closes
// them, deletes their addresses' rate-limit rows, and fails the test if a
// page of one logged or threw an error.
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

// Pause matching requests before they reach the server. Releasing a hold
// lets every request through. Teardown releases outstanding holds and drains
// the handlers even when a test fails before reaching the release.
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

// Records the errors of every page of the test's browser, and fails the
// test if there were any.
async function usePageProblems(
  { context }: { context: BrowserContext },
  use: (problems: readonly string[]) => Promise<void>,
): Promise<void> {
  const problems = await watchPageProblems(context);
  await use(problems);
  expect(problems, "errors the pages logged or threw").toStrictEqual([]);
}

// Once the test has passed, checks that every page it left open fits a phone.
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

// The server publishes its certificate before Playwright starts its workers.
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
