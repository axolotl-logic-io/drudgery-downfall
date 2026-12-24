// Every page of the site, as the phone checks render it
// (phone-controls.touch.test.tsx): each page's components, from fixed data, in
// the site's frame. A new page gets an entry in PHONE_PAGES, or in
// GRIMOIRE_PHONE_PAGES for a grimoire's. The test file mocks the reads and
// actions these pages read, and current-user.ts with current-user-test-kit.ts,
// so each entry sets the reads' answers through vi.mocked and signs in or out.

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
import { EVERY_DAY } from "@/constants/features/schedules/schedules.ts";
import { TIMER_COPY } from "@/copy/features/timer/timer.ts";
import { TASK_ID } from "@/domain/features/passages/task.ts";
import {
  readSignInLink,
  type SignInLink,
} from "@/server/features/accounts/sign-in-link-reads.ts";
import { readActivityNow } from "@/server/features/health/health-reads.ts";
import { readHome } from "@/server/features/home/home-reads.ts";
import {
  readScheduledPassages,
  readScheduleHeader,
} from "@/server/features/schedules/schedule-reads.ts";
import { EVERY_HOME_PIN } from "../../../../shared/home-pins-samples.ts";
import { named } from "../../../../shared/stable/named.ts";
import { SIGNED_IN_USER } from "../../shared/current-user-test-kit.ts";
import { samplePassageId } from "../../shared/id-test-kit.ts";
import { MABEL_ACTIVITY } from "../shared/health-reads-test-kit.ts";
import {
  LONG_GRIMOIRE_NAME,
  NO_PARAMS,
  noData,
  type PhonePage,
  signedInPage,
  signedOut,
} from "../shared/phone-page-parts-test-kit.tsx";
import { STREAK_GRIMOIRE } from "../shared/streak-grimoire-samples.ts";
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
    name: "Home, with a grimoire's streaks and dates coming up",
    path: [],
    render: signedInPage(
      () => {
        scheduleData();
        const passageId = samplePassageId();
        vi.mocked(readScheduledPassages).mockResolvedValue([
          {
            ...PHONE_SCHEDULE,
            days: EVERY_DAY,
            type: "task",
            grimoire: LONG_GRIMOIRE_NAME,
            grimoireId: STREAK_GRIMOIRE.grimoire.id,
            passageId,
            ownerTimeZone: "UTC",
          },
        ]);
        vi.mocked(readHome).mockResolvedValue({
          today: "2026-12-18",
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
          taskPassages: { choices: [], defaultId: undefined },
          todayTasks: [
            {
              id: TASK_ID.parse("6a1d4f8b-2c5e-4a9d-8b3f-7e0c2d5a9b4e"),
              text: "Outline the next section",
              passageId,
              checkedOff: false,
            },
          ],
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
