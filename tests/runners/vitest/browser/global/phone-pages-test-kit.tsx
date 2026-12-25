// Every page of the site, as the phone checks render it
// (phone-controls.touch.test.tsx): each page's components, from fixed data, in
// the site's frame. A new page gets an entry in PHONE_PAGES, or in
// GRIMOIRE_PHONE_PAGES for a grimoire's. The test file mocks the reads and
// actions these pages read, and current-user.ts with current-user-test-kit.ts,
// so each entry sets the reads' answers through vi.mocked and signs in or out.

import type { JSX } from "react";
import { vi } from "vitest";
import { page } from "vitest/browser";
import { MABEL_ACTIVITY } from "#tests/runners/vitest/browser/shared/health-reads-test-kit.ts";
import {
  LONG_GRIMOIRE_NAME,
  NO_PARAMS,
  noData,
  type PhonePage,
  signedInPage,
  signedOut,
} from "#tests/runners/vitest/browser/shared/phone-page-parts-test-kit.tsx";
import {
  FERN,
  STREAK_GRIMOIRE,
} from "#tests/runners/vitest/browser/shared/streak-grimoire-samples.ts";
import { SIGNED_IN_USER } from "#tests/runners/vitest/shared/current-user-test-kit.ts";
import { EVERY_HOME_PIN } from "#tests/shared/home-pins-samples.ts";
import { named } from "#tests/shared/stable/named.ts";
import BadlandsPage from "@/app/badlands/page.tsx";
import CreditsPage from "@/app/credits/page.tsx";
import SignInLinkPage from "@/app/login/link/page.tsx";
import SignInPage from "@/app/login/page.tsx";
import HomePage from "@/app/page.tsx";
import SettingsPage from "@/app/settings/page.tsx";
import SignUpPage from "@/app/signup/page.tsx";
import InvalidTimerPage from "@/app/timer/[...invalid]/page.tsx";
import TimerPage from "@/app/timer/page.tsx";
import { SharedTimer } from "@/components/features/timer/shared-timer.tsx";
import { TIMER_COPY } from "@/copy/features/timer/timer.ts";
import {
  readSignInLink,
  type SignInLink,
} from "@/server/features/accounts/sign-in-link-reads.ts";
import { readActivityNow } from "@/server/features/health/health-reads.ts";
import { readHome } from "@/server/features/home/home-reads.ts";
import { GRIMOIRE_PHONE_PAGES } from "./phone-grimoire-pages-test-kit.tsx";

// A sign-in link's token, in the shape links have.
const LINK_TOKEN = "Ab3_-Ab3_-Ab3_-Ab3_-Ab3_-Ab3_-Ab3_-Ab3_-Ab3";

// A sign-in link's page, for a link that readSignInLink finds or not.
function linkPage(link: SignInLink | undefined): () => Promise<JSX.Element> {
  return signedOut(() => {
    vi.mocked(readSignInLink).mockResolvedValue(link);
    return SignInLinkPage({
      params: NO_PARAMS,
      searchParams: Promise.resolve({ token: LINK_TOKEN }),
    });
  });
}

const PHONE_PAGES: readonly PhonePage[] = [
  {
    name: "Home, with a grimoire's streaks",
    path: [],
    render: signedInPage(
      () => {
        vi.mocked(readHome).mockResolvedValue({
          pins: EVERY_HOME_PIN,
          streaks: [
            {
              ...STREAK_GRIMOIRE,
              grimoire: {
                ...STREAK_GRIMOIRE.grimoire,
                name: LONG_GRIMOIRE_NAME,
              },
            },
          ],
          oneOffs: [
            {
              ...FERN,
              grimoire: { ...FERN.grimoire, name: LONG_GRIMOIRE_NAME },
            },
          ],
          snoozes: [],
          taskPassages: { choices: [], defaultId: undefined },
        });
      },
      () => HomePage(),
    ),
  },
  {
    name: "the Badlands, with monsters within reach",
    path: ["badlands"],
    render: signedInPage(
      () => {
        vi.mocked(readActivityNow).mockResolvedValue({
          ...MABEL_ACTIVITY,
          fight: undefined,
        });
      },
      () => BadlandsPage(),
    ),
  },
  {
    name: "the Credits page",
    path: ["credits"],
    render: signedOut(CreditsPage),
  },
  {
    name: "the sign-in page",
    render: signedOut(() =>
      SignInPage({ params: NO_PARAMS, searchParams: NO_PARAMS }),
    ),
  },
  { name: "the sign-up page", render: signedOut(SignUpPage) },
  // A link that works, for a signed-up account, so continuing needs no name.
  { name: "a sign-in link's page", render: linkPage({ needsName: false }) },
  { name: "an expired sign-in link's page", render: linkPage(undefined) },
  ...GRIMOIRE_PHONE_PAGES,
  {
    name: "the Timer before the first start",
    path: ["timer"],
    render: signedInPage(noData, TimerPage),
  },
  {
    name: "a shared timer",
    path: ["timer", "user", SIGNED_IN_USER.id],
    render: signedOut(() => (
      <SharedTimer
        account={SIGNED_IN_USER.id}
        initial={{ workMinutes: 120, breakMinutes: 60, startMs: 0 }}
      />
    )),
    open: async (): Promise<void> => {
      await page
        .getByRole(...named("timer", TIMER_COPY.remainingLabel))
        .findElement();
    },
  },
  {
    name: "a link to the former global timer",
    path: ["timer", "120", "60", "0"],
    render: signedInPage(noData, () =>
      InvalidTimerPage({
        params: Promise.resolve({ invalid: ["120", "60", "0"] }),
        searchParams: NO_PARAMS,
      }),
    ),
  },
  {
    name: "the Settings page",
    path: ["settings"],
    render: signedInPage(noData, SettingsPage),
  },
];

export { PHONE_PAGES };
