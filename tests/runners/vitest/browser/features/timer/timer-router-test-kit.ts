// The Timer page's route in a browser test, where nothing navigates. A test
// can mock usePathname for another page. A test file mocks next/navigation with
// it:
//   vi.mock(import("next/navigation"), () => import("./timer-router-test-kit.ts"));

import { ReadonlyURLSearchParams } from "next/dist/client/components/readonly-url-search-params.js";
import { type Mock, vi } from "vitest";
import { createRouter } from "#tests/runners/vitest/shared/router-test-kit.ts";

// Next's own, which the code that sends a Server Action calls when the action
// rejects.
type Navigation = typeof import("next/navigation");

const { unstable_rethrow }: Pick<Navigation, "unstable_rethrow"> =
  await vi.importActual<Navigation>("next/navigation");

const timerRouter = createRouter({});

function router(): typeof timerRouter {
  return timerRouter;
}

const pathname: Mock<() => string> = vi.fn(() => "/timer");

function searchParams(): ReadonlyURLSearchParams {
  return new ReadonlyURLSearchParams();
}

export {
  pathname as usePathname,
  router as useRouter,
  searchParams as useSearchParams,
  unstable_rethrow,
};
