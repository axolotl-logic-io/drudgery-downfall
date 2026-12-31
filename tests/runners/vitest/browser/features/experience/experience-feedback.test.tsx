import type { JSX } from "react";
import { describe, expect, onTestFinished, test, vi } from "vitest";
import { page } from "vitest/browser";
import { readActivityNow } from "#tests/runners/vitest/browser/shared/health-reads-test-kit.ts";
import { render } from "#tests/runners/vitest/browser/shared/render-with-text-test-kit.tsx";
import { boxOfNow, setViewport } from "#tests/runners/vitest/browser/shared/stable/browser.ts";
import { SIGNED_IN_USER, signInAs } from "#tests/runners/vitest/shared/current-user-test-kit.ts";
import { sampleActivity } from "#tests/runners/vitest/shared/health-test-kit.ts";
import { GLUTTON } from "#tests/shared/fight-view-test-kit.ts";
import { NARROWEST_VIEWPORT } from "#tests/shared/sideways-scroll-test-kit.ts";
import { t } from "#tests/shared/site-text.ts";
import { named } from "#tests/shared/stable/named.ts";
import type { Experience } from "@/domain/features/experience/experience.ts";
import type {
  MonsterDamage,
  MonsterSlayings,
} from "@/domain/features/experience/feedback-totals.ts";
import { experienceOf } from "@/rules/features/experience/experience.ts";
import { ExperienceFeedback } from "@/web/features/experience/experience-feedback.tsx";
import { SiteHeader } from "@/web/features/site/site-header.tsx";
import { TrailBand } from "@/web/features/site/trail-band.tsx";

vi.mock(
  import("@/server/features/health/health-reads.ts"),
  () => import("#tests/runners/vitest/browser/shared/health-reads-test-kit.ts"),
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
    goldEarned = 0,
    damage = 0,
    wordSaves = 0,
    slayings = 0,
  }: {
    readonly goldEarned?: number;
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
  readActivityNow.mockResolvedValueOnce({
    ...sampleActivity(),
    feedback: {
      experience: experience.experience,
      checkOffs: experience.counts["checking-off"],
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
    <ExperienceFeedback>
      <div key={route}>{header}</div>
    </ExperienceFeedback>
  );
}

function sentences(texts: readonly string[]): string {
  const end = t("experience.messageEnd");
  return texts
    .map((text) => `${text}${end}`)
    .join("")
    .trim();
}

describe("experience feedback", () => {
  test("a gain in experience shows below the header, and a loss shows nothing", async () => {
    signInAs(SIGNED_IN_USER);
    await setViewport(NARROWEST_VIEWPORT);
    const screen = await render(await frame(BEFORE));
    const status = page.getByRole(...named("status", t("experience.heading")));

    expect(status.element()).toBeEmptyDOMElement();

    await screen.rerender(await frame(AFTER, "Grimoire overview"));
    const message = status.getByText(sentences([t("experience.worth", { experience: 3 })]));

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
      shown: "two messages",
      after: BEFORE,
      gains: { wordSaves: 1, goldEarned: 2, damage: 3 },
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
    const status = page.getByRole(...named("status", t("experience.heading")));
    vi.advanceTimersByTime(stays - 1);

    expect(vi.getTimerCount()).toBe(1);

    vi.advanceTimersByTime(1);
    vi.useRealTimers();

    await expect.element(status).toBeEmptyDOMElement();
  });

  test("a notice of several gains reads as separate sentences", async () => {
    const gains = { goldEarned: 2, damage: 3, slayings: 1 };
    signInAs(SIGNED_IN_USER);
    const screen = await render(await frame(BEFORE));
    await screen.rerender(await frame(NEXT_CIRCLE, "Tasks", gains));

    await expect
      .element(page.getByRole(...named("status", t("experience.heading"))))
      .toHaveTextContent(
        sentences([
          t("experience.worth", { experience: 120 }),
          t("experience.circleReached", { circle: 7, title: "Initiate" }),
          t("experience.goldFound", { gold: gains.goldEarned }),
          t("experience.damageDealt", { damage: gains.damage }),
          t("experience.slew", { monster: GLUTTON.name }),
        ]),
      );
  });
});
