// Every page of the site, as the phone checks render it
// (phone-pages.touch.browser.test.tsx): each page's components, from fixed
// data, in the site's frame. A new page gets an entry in PHONE_PAGES, or in
// GRIMOIRE_PHONE_PAGES for a quest's. The test file mocks the reads and
// actions these pages read, and current-user.ts with
// current-user-test-kit.ts, so each entry sets the reads' answers through
// vi.mocked and signs in or out.

import type { JSX } from "react";
import { vi } from "vitest";
import { page } from "vitest/browser";
import BadlandsPage from "@/app/badlands/page.tsx";
import CreditsPage from "@/app/credits/page.tsx";
import SignInLinkPage from "@/app/login/link/page.tsx";
import SignInPage from "@/app/login/page.tsx";
import HomePage from "@/app/page.tsx";
import ProfilePage from "@/app/profile/page.tsx";
import SettingsPage from "@/app/settings/page.tsx";
import SignUpPage from "@/app/signup/page.tsx";
import FixedTimerPage from "@/app/timer/[work]/[break]/[start]/page.tsx";
import TimerPage from "@/app/timer/page.tsx";
import { SharedTimer } from "@/components/features/timer/shared-timer.tsx";
import { TIMER_COPY } from "@/copy/timer.ts";
import {
  readSignInLink,
  type SignInLink,
} from "@/server/db/features/accounts/sign-in-link-reads.ts";
import { readActivityNow } from "@/server/db/features/health/health-reads.ts";
import {
  readScheduleHeader,
  readTodaySchedules,
} from "@/server/db/features/schedules/schedule-reads.ts";
import { readStreakTaskPassages } from "@/server/db/features/streaks/streak-add-reads.ts";
import { readStreakGrimoires } from "@/server/db/features/streaks/streak-reads.ts";
import { named } from "../../support/stable/named.ts";
import { SIGNED_IN_USER } from "../auth/current-user-test-kit.ts";
import { MABEL_ACTIVITY } from "../health/health-reads-test-kit.ts";
import { STREAK_GRIMOIRE } from "../streaks/streak-grimoire-fixtures.ts";
import { GRIMOIRE_PHONE_PAGES } from "./phone-grimoire-pages-test-kit.tsx";
import {
  LONG_GRIMOIRE_NAME,
  NO_PARAMS,
  noData,
  type PhonePage,
  signedInPage,
  signedOut,
} from "./phone-page-test-kit.tsx";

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

const PHONE_SCHEDULE = {
  id: "writing",
  name: "Essay draft",
  startMinute: 480,
  endMinute: 720,
  color: 0,
} as const;

function scheduleData(): void {
  vi.mocked(readScheduleHeader).mockResolvedValue({
    name: PHONE_SCHEDULE.name,
    color: PHONE_SCHEDULE.color,
  });
}

const PHONE_PAGES: readonly PhonePage[] = [
  {
    name: "Home, with a quest's streaks and dates coming up",
    path: [],
    render: signedInPage(
      () => {
        scheduleData();
        vi.mocked(readTodaySchedules).mockResolvedValue({
          today: "2026-12-18",
          passages: [
            {
              name: PHONE_SCHEDULE.name,
              color: PHONE_SCHEDULE.color,
              hours: [
                {
                  id: PHONE_SCHEDULE.id,
                  startMinute: PHONE_SCHEDULE.startMinute,
                  endMinute: PHONE_SCHEDULE.endMinute,
                },
              ],
              type: "task",
              grimoire: LONG_GRIMOIRE_NAME,
              questId: STREAK_GRIMOIRE.quest.id,
              listId: "8c3e6a0d-4f7b-4c1e-9d5a-2b8f4e6c0a3d",
              tasks: [
                {
                  id: "6a1d4f8b-2c5e-4a9d-8b3f-7e0c2d5a9b4e",
                  text: "Outline the next section",
                  checkedOff: false,
                },
              ],
            },
          ],
        });
        vi.mocked(readStreakTaskPassages).mockResolvedValue({
          choices: [],
          defaults: {},
        });
        vi.mocked(readStreakGrimoires).mockResolvedValue([
          {
            ...STREAK_GRIMOIRE,
            quest: { ...STREAK_GRIMOIRE.quest, name: LONG_GRIMOIRE_NAME },
          },
        ]);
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
          atStake: [],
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
  { name: "the sign-in page", render: signedOut(SignInPage) },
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
        theme={undefined}
      />
    )),
  },
  {
    name: "a running timer",
    path: ["timer", "120", "60", "0"],
    render: signedInPage(noData, () =>
      FixedTimerPage({
        params: Promise.resolve({ work: "120", break: "60", start: "0" }),
        searchParams: NO_PARAMS,
      }),
    ),
    open: async (): Promise<void> => {
      await page
        .getByRole(...named("timer", TIMER_COPY.remainingLabel))
        .findElement();
    },
  },
  {
    name: "the Profile page",
    path: ["profile"],
    render: signedInPage(noData, ProfilePage),
  },
  {
    name: "the Settings page",
    path: ["settings"],
    render: signedInPage(noData, SettingsPage),
  },
];

export { PHONE_PAGES };
