import type { JSX } from "react";
import { describe, expect, onTestFinished, test, vi } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-react";
import { readFeedbackTotals } from "#tests/runners/vitest/browser/shared/experience-reads-test-kit.ts";
import {
  boxOfNow,
  reduceMotion,
  setViewport,
} from "#tests/runners/vitest/browser/shared/stable/browser.ts";
import {
  SIGNED_IN_USER,
  signInAs,
} from "#tests/runners/vitest/shared/current-user-test-kit.ts";
import { GLUTTON } from "#tests/shared/fight-view-test-kit.ts";
import { NARROWEST_VIEWPORT } from "#tests/shared/sideways-scroll-test-kit.ts";
import { named } from "#tests/shared/stable/named.ts";
import { ExperienceFeedback } from "@/components/features/experience/experience-feedback.tsx";
import { SignedInHeader } from "@/components/features/site/signed-in-header.tsx";
import { TrailBand } from "@/components/features/site/trail-band.tsx";
import { EXPERIENCE_COPY } from "@/copy/features/experience/experience.ts";
import type { Experience } from "@/domain/features/experience/experience.ts";
import type {
  MonsterDamage,
  MonsterSlayings,
} from "@/domain/features/experience/feedback-totals.ts";
import { experienceOf } from "@/rules/features/experience/experience.ts";

vi.mock(
  import("@/server/features/accounts/current-user.ts"),
  () => import("#tests/runners/vitest/shared/current-user-test-kit.ts"),
);
vi.mock(
  import("@/server/features/experience/experience-reads.ts"),
  () =>
    import("#tests/runners/vitest/browser/shared/experience-reads-test-kit.ts"),
);
vi.mock(
  import("next/navigation"),
  () => import("#tests/runners/vitest/shared/router-test-kit.ts"),
);

const BEFORE = experienceOf(
  {
    adding: 2,
    "checking-off": 0,
    writing: 0,
    slaying: 0,
  },
  0,
);
const AFTER = experienceOf({ ...BEFORE.counts, "checking-off": 1 }, 0);
const NEXT_CIRCLE = experienceOf({ ...BEFORE.counts, "checking-off": 40 }, 0);

async function frame(
  experience: Experience,
  route = "Tasks",
  {
    healing = 0,
    damage = 0,
    wordSaves = 0,
    slayings = 0,
  }: {
    readonly healing?: number;
    readonly damage?: number;
    readonly wordSaves?: number;
    readonly slayings?: number;
  } = {},
): Promise<JSX.Element> {
  const hits: MonsterDamage[] = [];
  if (damage > 0) {
    hits.push({ monster: GLUTTON, amount: damage });
  }
  const slain: MonsterSlayings[] = [];
  if (slayings > 0) {
    slain.push({ monster: GLUTTON, count: slayings });
  }
  readFeedbackTotals.mockResolvedValueOnce({
    experience: experience.experience,
    checkOffs: experience.counts["checking-off"],
    wordSaves,
    healing,
    damage: hits,
    slain,
  });
  const header = await SignedInHeader({
    trail: <TrailBand items={[{ label: route }]} />,
  });
  return (
    <ExperienceFeedback>
      <div key={route}>{header}</div>
    </ExperienceFeedback>
  );
}

describe("experience feedback", () => {
  test("a gain in experience shows below the header, and a loss shows nothing", async () => {
    await reduceMotion("no-preference");
    signInAs(SIGNED_IN_USER);
    await setViewport(NARROWEST_VIEWPORT);
    const screen = await render(await frame(BEFORE));
    const status = page.getByRole(...named("status", EXPERIENCE_COPY.heading));

    expect(status.element()).toBeEmptyDOMElement();

    await screen.rerender(await frame(AFTER, "Grimoire overview"));
    const message = status.getByText("+3 experience.");

    await expect.element(message).toBeInViewport({ ratio: 1 });

    const notice = status.element().firstElementChild;

    expect(notice).toBeInstanceOf(HTMLElement);
    expect(notice && getComputedStyle(notice).animationName).not.toBe("none");

    const header = page.getByRole("banner").element();

    expect(boxOfNow(message).top).toBeGreaterThan(boxOfNow(header).bottom);

    await screen.rerender(await frame(BEFORE));

    expect(status.element()).toBeEmptyDOMElement();
  });

  test.for([
    {
      shown: "one message",
      after: BEFORE,
      gains: { wordSaves: 1, healing: 2 },
      stays: 2500,
    },
    {
      shown: "two messages",
      after: BEFORE,
      gains: { wordSaves: 1, healing: 2, damage: 3 },
      stays: 4000,
    },
    {
      shown: "a new circle and a slain monster",
      after: NEXT_CIRCLE,
      gains: { slayings: 1 },
      stays: 7500,
    },
  ])("a notice of $shown stays $stays ms", async ({ after, gains, stays }) => {
    signInAs(SIGNED_IN_USER);
    const screen = await render(await frame(BEFORE));
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    onTestFinished(() => {
      vi.useRealTimers();
    });
    await screen.rerender(await frame(after, "Tasks", gains));
    const status = page.getByRole(...named("status", EXPERIENCE_COPY.heading));
    vi.advanceTimersByTime(stays - 1);

    expect(vi.getTimerCount()).toBe(1);

    vi.advanceTimersByTime(1);
    // A wait would move the fake clock on.
    vi.useRealTimers();

    await expect.element(status).toBeEmptyDOMElement();
  });

  test("a notice of several gains reads as separate sentences", async () => {
    const gains = { healing: 2, damage: 3, slayings: 1 };
    signInAs(SIGNED_IN_USER);
    const screen = await render(await frame(BEFORE));
    await screen.rerender(await frame(NEXT_CIRCLE, "Tasks", gains));

    await expect
      .element(page.getByRole(...named("status", EXPERIENCE_COPY.heading)))
      .toHaveTextContent(
        "+120 experience. Reached circle 7 · Initiate. +2 health. 3 damage dealt. Slew the Glutton.",
      );
  });
});
