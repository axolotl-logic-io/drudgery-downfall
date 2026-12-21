import { ReadonlyURLSearchParams } from "next/dist/client/components/readonly-url-search-params.js";
// The Timer page's route in a browser test, where nothing navigates. A
// test file mocks next/navigation with it:
//   vi.mock(import("next/navigation"), () => import("../../support/timer/timer-router.ts"));
import { createRouter } from "../../component-integration/components/router-test-kit.ts";

const timerRouter = createRouter({});

function router(): typeof timerRouter {
  return timerRouter;
}

function pathname(): string {
  return "/timer";
}

function searchParams(): ReadonlyURLSearchParams {
  return new ReadonlyURLSearchParams();
}

export {
  pathname as usePathname,
  router as useRouter,
  searchParams as useSearchParams,
};
