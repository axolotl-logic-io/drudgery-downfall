// A timer link that names no timer says so, in the mode that its query
// asks for, under the header that its address gets.

import type { JSX } from "react";
import { describe, expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-react";
import { inSiteFrame } from "#tests/runners/vitest/browser/shared/site-frame-test-kit.tsx";
import { signOut } from "#tests/runners/vitest/shared/current-user-test-kit.ts";
import { named } from "#tests/shared/stable/named.ts";
import InvalidTimerPage, { metadata } from "@/app/timer/[...invalid]/page.tsx";
import StreamTimerPage, {
  generateMetadata,
} from "@/app/timer/user/[account]/page.tsx";
import { HeaderAt } from "@/components/features/site/header-at.tsx";
import { TIMER_COPY } from "@/copy/features/timer/timer.ts";
import { pageTitle } from "@/copy/shared/site.ts";
import { isTimerFocus } from "@/util/features/timer/timer-path.ts";
import { PANEL_ACCOUNT } from "./timer-test-kit.tsx";

vi.mock(import("next/navigation"), () => import("./timer-router-test-kit.ts"));
vi.mock(
  import("@/server/features/accounts/current-user.ts"),
  () => import("#tests/runners/vitest/shared/current-user-test-kit.ts"),
);
vi.mock(import("@/server/features/timer/current-timer-reads.ts"), () => ({
  readSharedTimer: vi.fn(),
}));

interface Query {
  readonly mode?: string;
}

interface TimerLink {
  readonly link: string;
  readonly path: readonly string[];
  readonly open: (query: Query) => Promise<JSX.Element>;
}

const LINKS: readonly TimerLink[] = [
  {
    link: "with too few parts",
    path: ["timer", "25"],
    open: (query: Query) =>
      InvalidTimerPage({
        params: Promise.resolve({ invalid: ["25"] }),
        searchParams: Promise.resolve({ ...query }),
      }),
  },
  {
    link: "to the former global timer",
    path: ["timer", "25", "15", "0"],
    open: (query: Query) =>
      InvalidTimerPage({
        params: Promise.resolve({ invalid: ["25", "15", "0"] }),
        searchParams: Promise.resolve({ ...query }),
      }),
  },
  {
    link: "to no account",
    path: ["timer", "user", "nobody"],
    open: (query: Query) =>
      StreamTimerPage({
        params: Promise.resolve({ account: "nobody" }),
        searchParams: Promise.resolve({ ...query }),
      }),
  },
];

// Opens the link as the site does, where the page and the header's slot
// (src/app/@header/[...path]/page.tsx) read the same query.
async function openLink(
  { path, open }: TimerLink,
  query: Query,
): Promise<void> {
  signOut();
  await render(
    await inSiteFrame(
      await open(query),
      await HeaderAt({ path, timerFocus: isTimerFocus(query.mode) }),
    ),
  );
}

describe("a timer link that names no timer", () => {
  test("names the problem in the page's title", () => {
    expect(metadata.title).toBe(pageTitle(TIMER_COPY.invalidHeading));
  });

  test.for([
    { account: "nobody", title: TIMER_COPY.invalidTitle },
    { account: PANEL_ACCOUNT, title: TIMER_COPY.sharedTitle },
  ])("a link to $account has the title $title", async ({ account, title }) => {
    const metadataOfLink = await generateMetadata({
      params: Promise.resolve({ account }),
      searchParams: Promise.resolve({}),
    });

    expect(metadataOfLink.title).toBe(title);
  });

  test.for(LINKS)("$link says so under the header", async (link) => {
    await openLink(link, {});

    await expect
      .element(page.getByRole(...named("heading", TIMER_COPY.invalidHeading)))
      .toBeVisible();
    await expect
      .element(
        page
          .getByRole("banner")
          .getByRole(...named("button", TIMER_COPY.openPanel)),
      )
      .toBeVisible();
  });

  // The Focus Timer has neither the header nor its panels.
  test.for(LINKS)(
    "$link shows nothing else in the Focus Timer",
    async (link) => {
      await openLink(link, { mode: "focus" });

      await expect
        .element(page.getByRole(...named("heading", TIMER_COPY.invalidHeading)))
        .toBeVisible();
      await expect.element(page.getByRole("banner")).not.toBeInTheDocument();
      await expect
        .element(page.getByRole(...named("button", TIMER_COPY.openPanel)))
        .not.toBeInTheDocument();
    },
  );
});
