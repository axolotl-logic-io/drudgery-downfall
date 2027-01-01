import type { CDPSession } from "@playwright/test";
import { PAGES, type PageRow } from "#tests/runners/playwright/global/every-page-test-kit.ts";
import {
  LARGE,
  type SeededSite,
  seedSite,
} from "#tests/runners/playwright/global/seeded-site-test-kit.ts";
import { addSession } from "#tests/runners/playwright/shared/log-in-test-kit.ts";
import { open } from "#tests/runners/playwright/shared/stable/playwright.ts";
import { findUserByEmail, testUser } from "#tests/shared/test-database/user-test-kit.ts";
import type { User } from "@/domain/features/accounts/user.ts";
import { sampleAccount, saveMetrics, slowDown, test } from "./measurement-test-kit.ts";
import { readRecording, totalOf, whenQuiet } from "./page-recorder-test-kit.ts";

const BYTES_PER_KB = 1024;

// These show another page, or only say that something is missing.
const MEASURED_ON_REQUEST = new Set([
  "Former address of Zotero setup",
  "Former address of a collection",
  "Former address of a search",
  "Former address of an essay",
  "Former global timer link",
  "Former timer address",
  "Invalid timer link",
  "Missing goal",
  "Missing passage",
  "Unknown sign-in link",
]);

interface Accounts {
  readonly site: SeededSite;
  readonly sample: User;
}

let made: Accounts | undefined;

/** Makes the accounts once. The fixtures of other tests delete every account. */
async function accounts(): Promise<Accounts> {
  if (made === undefined || (await findUserByEmail(made.sample.email)) === undefined) {
    made = { site: await seedSite(await testUser(), LARGE), sample: await sampleAccount() };
  }
  return made;
}

function visitorOf({ isSignedOut, isResting }: PageRow, path: string): User | undefined {
  if (made === undefined || isSignedOut === true) {
    return undefined;
  }
  const { site, sample } = made;
  if (isResting === true) {
    return site.resting;
  }
  const isOfSite = [site.goal, site.skirmish, site.otherSkirmish, site.account.id].some((id) =>
    path.includes(id),
  );
  return isOfSite ? site.account : sample;
}

/** Counts what the browser downloads, as compressed. */
async function countDownloads(session: CDPSession): Promise<ReadonlyMap<string, number>> {
  const types = new Map<string, string>();
  const bytes = new Map<string, number>();
  session.on("Network.responseReceived", ({ requestId, type }) => {
    types.set(requestId, type);
  });
  session.on("Network.loadingFinished", ({ requestId, encodedDataLength }) => {
    const type = types.get(requestId) ?? "Other";
    bytes.set(type, (bytes.get(type) ?? 0) + encodedDataLength);
  });
  await session.send("Network.enable");
  return bytes;
}

for (const [file, rows] of Object.entries(PAGES)) {
  for (const row of rows) {
    const annotation = [{ type: "where", description: `/${file.replace(/\/?page\.tsx$/u, "")}` }];
    if (MEASURED_ON_REQUEST.has(row.name)) {
      annotation.push({ type: "on request", description: "" });
    }
    test(`page: ${row.name}`, { annotation }, async ({ recordedPage: page }) => {
      const path = row.path((await accounts()).site);
      const visitor = visitorOf(row, path);
      if (visitor !== undefined) {
        await addSession(page, visitor);
      }
      // The server loads a page's code when somebody first asks for it.
      await page.request.get(path);

      const session = await page.context().newCDPSession(page);
      const downloads = await countDownloads(session);
      await slowDown(session);
      await open(page, path);
      await whenQuiet(page);

      const { entries, timeOrigin, firstByteAt, elements, rebuilt } = await readRecording(page);
      const firstPaint = entries.find(({ kind }) => kind === "first-paint");
      const largestPaint = entries.findLast(({ kind }) => kind === "largest-paint");
      if (firstPaint === undefined || largestPaint === undefined) {
        throw new Error("The browser did not report when it painted the page");
      }
      await saveMetrics({
        ttfb: firstByteAt,
        fcp: firstPaint.value,
        lcp: largestPaint.value,
        cls: totalOf(entries, "shift", timeOrigin),
        blocking: totalOf(entries, "blocking", firstPaint.at),
        scriptKb: (downloads.get("Script") ?? 0) / BYTES_PER_KB,
        htmlKb: (downloads.get("Document") ?? 0) / BYTES_PER_KB,
        elements,
        rebuilt,
      });
    });
  }
}
