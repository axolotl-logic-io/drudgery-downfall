import { Fragment, type JSX } from "react";
import { describe, expect, onTestFinished, test, vi } from "vitest";
import { page } from "vitest/browser";
import { readActivityNow } from "#tests/runners/vitest/browser/shared/health-reads-test-kit.ts";
import { render } from "#tests/runners/vitest/browser/shared/render-with-text-test-kit.tsx";
import {
  boxOfNow,
  nextRenderingUpdate,
  setViewport,
} from "#tests/runners/vitest/browser/shared/stable/browser.ts";
import { SIGNED_IN_USER, signInAs } from "#tests/runners/vitest/shared/current-user-test-kit.ts";
import { sampleActivity } from "#tests/runners/vitest/shared/health-test-kit.ts";
import { GLUTTON } from "#tests/shared/fight-view-test-kit.ts";
import { NARROWEST_VIEWPORT } from "#tests/shared/sideways-scroll-test-kit.ts";
import { t } from "#tests/shared/site-text.ts";
import { named } from "#tests/shared/stable/named.ts";
import type { MonsterDamage, MonsterSlayings } from "@/domain/features/health/feedback-totals.ts";
import { GainFeedback } from "@/web/features/health/gain-feedback.tsx";
import { SiteHeader } from "@/web/features/site/site-header.tsx";
import { TrailBand } from "@/web/features/site/trail-band.tsx";

vi.mock(
  import("@/server/features/health/health-reads.ts"),
  () => import("#tests/runners/vitest/browser/shared/health-reads-test-kit.ts"),
);
const NOTHING: Gains = {};
const FAR_DOWN = 400;

interface Gains {
  readonly checkOffs?: number;
  readonly wordSaves?: number;
  readonly goldEarned?: number;
  readonly damage?: number;
  readonly slayings?: number;
}

async function frame(
  { checkOffs = 0, goldEarned = 0, damage = 0, wordSaves = 0, slayings = 0 }: Gains,
  route = "Tasks",
): Promise<JSX.Element> {
  const hits: MonsterDamage[] = [];
  if (damage > 0) {
    hits.push({ monster: GLUTTON, amount: damage });
  }
  const slain: MonsterSlayings[] = [];
  if (slayings > 0) {
    slain.push({ monster: GLUTTON, count: slayings });
  }
  readActivityNow.mockResolvedValueOnce({
    ...sampleActivity(),
    feedback: {
      checkOffs,
      wordSaves,
      goldEarned,
      damage: hits,
      slain,
    },
  });
  const header = await SiteHeader({
    trail: <TrailBand items={[{ label: route }]} />,
  });
  return (
    <>
      <GainFeedback>
        <Fragment key={route}>{header}</Fragment>
      </GainFeedback>
      <div style={{ height: "200vh" }} />
    </>
  );
}

function sentences(texts: readonly string[]): string {
  const end = t("gains.messageEnd");
  return texts
    .map((text) => `${text}${end}`)
    .join("")
    .trim();
}

describe("what the reader gained", () => {
  test("gold shows below the header, and a loss shows nothing", async () => {
    signInAs(SIGNED_IN_USER);
    await setViewport(NARROWEST_VIEWPORT);
    const screen = await render(await frame(NOTHING));
    const status = page.getByRole(...named("status", t("gains.heading")));

    expect(status.element()).toBeEmptyDOMElement();

    await screen.rerender(await frame({ checkOffs: 1, goldEarned: 3 }, "Goal overview"));
    const message = status.getByText(sentences([t("gains.goldFound", { gold: 3 })]));

    await expect.element(message).toBeInViewport({ ratio: 1 });

    const notice = status.element().firstElementChild;

    expect(notice).toBeInstanceOf(HTMLElement);
    expect(notice && getComputedStyle(notice).animationName).not.toBe("none");

    const menu = page.getByRole(...named("button", t("sitePanel.title")));

    expect(boxOfNow(status).top).toBeCloseTo(boxOfNow(menu).bottom);

    window.scrollTo(0, FAR_DOWN);
    await nextRenderingUpdate();

    expect(boxOfNow(menu).bottom).toBeLessThan(0);
    expect(boxOfNow(status).top).toBe(0);

    await screen.rerender(await frame(NOTHING));

    expect(status.element()).toBeEmptyDOMElement();
  });

  test.for([
    {
      shown: "two messages",
      gains: { wordSaves: 1, goldEarned: 2, damage: 3 },
      stays: 4000,
    },
    {
      shown: "a prize and a slain monster",
      gains: { goldEarned: 30, slayings: 1 },
      stays: 6000,
    },
  ])("a notice of $shown stays $stays ms", async ({ gains, stays }) => {
    signInAs(SIGNED_IN_USER);
    const screen = await render(await frame(NOTHING));
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    onTestFinished(() => {
      vi.useRealTimers();
    });
    await screen.rerender(await frame(gains));
    const status = page.getByRole(...named("status", t("gains.heading")));
    vi.advanceTimersByTime(stays - 1);

    expect(vi.getTimerCount()).toBe(1);

    vi.advanceTimersByTime(1);
    vi.useRealTimers();

    await expect.element(status).toBeEmptyDOMElement();
  });

  test("a notice of several gains reads as separate sentences", async () => {
    const gains = { checkOffs: 1, goldEarned: 2, damage: 3, slayings: 1 };
    signInAs(SIGNED_IN_USER);
    const screen = await render(await frame(NOTHING));
    await screen.rerender(await frame(gains));

    await expect
      .element(page.getByRole(...named("status", t("gains.heading"))))
      .toHaveTextContent(
        sentences([
          t("gains.goldFound", { gold: gains.goldEarned }),
          t("gains.damageDealt", { damage: gains.damage }),
          t("gains.slew", { monster: GLUTTON.name }),
        ]),
      );
  });

  test.for([
    { name: "writing", gains: { wordSaves: 1, goldEarned: 4 }, shown: true },
    { name: "a companion's last hit", gains: { goldEarned: 30, slayings: 1 }, shown: true },
    { name: "nothing the reader did here", gains: { goldEarned: 4 }, shown: false },
  ])("gold from $name shows: $shown", async ({ gains, shown }) => {
    signInAs(SIGNED_IN_USER);
    const screen = await render(await frame(NOTHING));
    await screen.rerender(await frame(gains));
    const status = page.getByRole(...named("status", t("gains.heading")));
    const gold = status.getByText(t("gains.goldFound", { gold: gains.goldEarned }), {
      exact: false,
    });

    await expect.element(gold).toHaveLength(shown ? 1 : 0);
  });
});
