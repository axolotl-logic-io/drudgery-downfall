import type { JSX } from "react";
import { describe, expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import { render } from "#tests/runners/vitest/browser/shared/render-with-text-test-kit.tsx";
import { inSiteFrame } from "#tests/runners/vitest/browser/shared/site-frame-test-kit.tsx";
import { signOut } from "#tests/runners/vitest/shared/current-user-test-kit.ts";
import { t } from "#tests/shared/site-text.ts";
import { named } from "#tests/shared/stable/named.ts";
import InvalidTimerPage from "@/app/timer/[...invalid]/page.tsx";
import StreamTimerPage, {
  generateMetadata,
} from "@/app/timer/user/[account]/page.tsx";
import { HeaderAt } from "@/components/features/site/header-at.tsx";
import { isTimerFocus } from "@/util/features/timer/timer-path.ts";
import { PANEL_ACCOUNT } from "./timer-test-kit.tsx";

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
  test.for([
    {
      account: "nobody",
      title: t("site.pageTitle", { page: t("timer.invalidHeading") }),
    },
    {
      account: PANEL_ACCOUNT,
      title: t("site.pageTitle", { page: t("timer.sharedTitle") }),
    },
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
      .element(page.getByRole(...named("heading", t("timer.invalidHeading"))))
      .toBeVisible();
    await expect
      .element(
        page
          .getByRole("banner")
          .getByRole(...named("button", t("timer.openPanel"))),
      )
      .toBeVisible();
  });

  test.for(LINKS)(
    "$link shows nothing else in the Focus Timer",
    async (link) => {
      await openLink(link, { mode: "focus" });

      await expect
        .element(page.getByRole(...named("heading", t("timer.invalidHeading"))))
        .toBeVisible();
      await expect.element(page.getByRole("banner")).not.toBeInTheDocument();
      await expect
        .element(page.getByRole(...named("button", t("timer.openPanel"))))
        .not.toBeInTheDocument();
    },
  );
});
