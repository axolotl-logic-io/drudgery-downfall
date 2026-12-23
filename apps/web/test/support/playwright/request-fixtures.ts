import type { Page } from "@playwright/test";
import { test as base } from "./fixtures.ts";

// Answers how to release the hold.
type HoldRequests = (
  match: Parameters<Page["route"]>[0],
) => Promise<() => void>;

interface RequestFixtures {
  readonly holdRequests: HoldRequests;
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

const test = base.extend<RequestFixtures>({ holdRequests: useRequestHolds });

export { test };
