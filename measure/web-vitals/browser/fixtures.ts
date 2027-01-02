import {
  type BrowserContext,
  test as base,
  expect,
  type LaunchOptions,
  type WorkerInfo,
} from "@playwright/test";
import { eq } from "drizzle-orm";
import { chromiumCertificateArgument } from "#measure/web-vitals/site/chromium-certificate.ts";
import { currentRunId } from "#measure/web-vitals/site/run-environment.mts";
import { runRequestHeaders } from "#measure/web-vitals/site/run-requests.mts";
import { endRateLimitWindowsFor } from "#samples/rate-limits.ts";
import { deleteSampleUsers, sampleUser } from "#samples/users.ts";
import type { User } from "@/domain/features/accounts/user.ts";
import { type Database, getDb } from "@/server/shared/db/client.ts";
import { users } from "@/server/shared/db/tables/users.ts";
import { noonZone } from "./noon-zone.ts";
import { watchPageProblems } from "./page-problems.ts";

interface Fixtures {
  readonly account: User;
  readonly clientAddress: string;
}

interface AutoFixtures {
  readonly pageProblems: readonly string[];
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
  const account = { ...(await sampleUser()), timeZone: noonZone() };
  await database.update(users).set({ timeZone: account.timeZone }).where(eq(users.id, account.id));
  await use(account);
  await deleteSampleUsers();
}

function clientHeaders(clientAddress: string): Record<string, string> {
  return {
    ...runRequestHeaders(currentRunId()),
    "x-forwarded-for": clientAddress,
  };
}

async function useUniqueClientAddress(
  { context, clientAddress }: { context: BrowserContext; clientAddress: string },
  use: (context: BrowserContext) => Promise<void>,
): Promise<void> {
  await context.setExtraHTTPHeaders(clientHeaders(clientAddress));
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

async function usePageProblems(
  { context }: { context: BrowserContext },
  use: (problems: readonly string[]) => Promise<void>,
): Promise<void> {
  const problems = await watchPageProblems(context);
  await use(problems);
  expect(problems, "errors the pages logged or threw").toStrictEqual([]);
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
  database: [getDb(), { scope: "worker" }],
  nextClientAddress: [useClientAddresses, { scope: "worker" }],
  clientAddress: useClientAddress,
  context: useUniqueClientAddress,
  account: useAccount,
});

export { clientHeaders, test };
