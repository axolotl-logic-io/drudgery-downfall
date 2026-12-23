// A timer link that names no timer says so, in the theme and mode that its
// query asks for, under the header that its address gets.

import type { JSX } from "react";
import { describe, expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-react";
import InvalidTimerPage from "@/app/timer/[...invalid]/page.tsx";
import GlobalTimerPage from "@/app/timer/[work]/[break]/[start]/page.tsx";
import StreamTimerPage from "@/app/timer/user/[account]/page.tsx";
import { THEME_ATTRIBUTE } from "@/components/features/appearance/theme-choice.ts";
import { HeaderLinksAt } from "@/components/features/site/header-links.tsx";
import { TIMER_COPY } from "@/copy/features/timer/timer.ts";
import { isTimerFocus } from "@/util/features/timer/timer-path.ts";
import { named } from "../../../support/stable/named.ts";
import { signOut } from "../../accounts/current-user-test-kit.ts";
import { inSiteFrame } from "../site-frame-test-kit.tsx";

vi.mock(
  import("next/navigation"),
  () => import("../../../support/timer/timer-router-test-kit.ts"),
);
vi.mock(
  import("@/server/features/accounts/current-user.ts"),
  () => import("../../accounts/current-user-test-kit.ts"),
);
vi.mock(import("@/server/features/timer/current-timer-reads.ts"), () => ({
  readSharedTimer: vi.fn(),
}));

interface Query {
  readonly theme: string;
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
    link: "with a wrong length",
    path: ["timer", "0", "5", "never"],
    open: (query: Query) =>
      GlobalTimerPage({
        params: Promise.resolve({ work: "0", break: "5", start: "never" }),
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
      await HeaderLinksAt({ path, timerFocus: isTimerFocus(query.mode) }),
    ),
  );
}

describe("a timer link that names no timer", () => {
  test.each(LINKS)("$link keeps its theme", async (link) => {
    await openLink(link, { theme: "espresso-leather" });

    await expect
      .element(page.getByRole(...named("heading", TIMER_COPY.invalidHeading)))
      .toBeVisible();
    expect(document.documentElement).toHaveAttribute(
      THEME_ATTRIBUTE,
      "espresso-leather",
    );
    await expect
      .element(
        page
          .getByRole("banner")
          .getByRole(...named("button", TIMER_COPY.openPanel)),
      )
      .toBeVisible();
  });

  // The Focus Timer hides the header, so the page has the one Timer panel.
  test.each(LINKS)("$link keeps the Focus Timer", async (link) => {
    await openLink(link, { theme: "espresso-leather", mode: "focus" });

    await expect.element(page.getByRole("banner")).not.toBeInTheDocument();
    await expect
      .element(page.getByRole(...named("button", TIMER_COPY.openPanel)))
      .toBeVisible();
  });
});
