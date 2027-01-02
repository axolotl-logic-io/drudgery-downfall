import type { ComponentProps, JSX } from "react";
import { describe, expect, test, vi } from "vitest";
import { type Locator, page } from "vitest/browser";
import {
  ABANDONED_VIEW,
  CORRESPONDENCE_VIEW,
  FLED_VIEW,
  JUNIPER,
  LOST_VIEW,
  MARLOW,
  REMY,
  SKIRMISH_VIEW,
  WON_VIEW,
} from "#storybook/shared/skirmishes.ts";
import { render } from "#tests/runners/vitest/browser/shared/render-with-text-test-kit.tsx";
import { t } from "#tests/shared/site-text.ts";
import { named } from "#tests/shared/stable/named.ts";
import { IDLE_ROUNDS } from "@/shared/constants/skirmishes.ts";
import { BattleLog, StreamLog } from "@/web/features/skirmishes/battle-log.tsx";

const ATTACKED_AT = Date.parse("2026-12-19T05:00:00Z");

const MONSTER = { monster: SKIRMISH_VIEW.monster.name };

/** The endings that the stream view says in full above its log. */
const ENDINGS = [
  { name: "a lost fight", view: LOST_VIEW, ending: t("skirmish.log.defeated", MONSTER) },
  {
    name: "an abandoned fight",
    view: ABANDONED_VIEW,
    ending: t("skirmish.log.idle", { ...MONSTER, rounds: IDLE_ROUNDS }),
  },
  { name: "a fight whose host fled", view: FLED_VIEW, ending: t("skirmish.log.hostFled") },
];

function battleLog(props: Partial<ComponentProps<typeof BattleLog>> = {}): JSX.Element {
  return <BattleLog own={MARLOW.id} timeZone="UTC" view={SKIRMISH_VIEW} {...props} />;
}

const log = page.getByRole(...named("log", t("skirmish.log.heading")));

/** The lines under a heading, which is a round or a day. */
function part(name: string): Locator {
  return log.getByRole(...named("list", name));
}

function textsOf(rows: Locator): readonly (string | null)[] {
  return rows.elements().map(({ textContent }) => textContent);
}

describe("the battle log", () => {
  test("gives each line its time, and has the first one at its end", async () => {
    await render(battleLog());
    const first = log.getByRole("listitem").last();

    await expect.element(first.getByRole("time")).toHaveTextContent("1:00 PM");
    await expect
      .element(first.getByRole("time"))
      .toHaveAttribute("datetime", "2026-12-19T13:00:00.000Z");
    await expect
      .element(first)
      .toMatchTextContent(t("skirmish.log.began", { monster: SKIRMISH_VIEW.monster.name }));
    await expect.element(log.getByRole("listitem")).toHaveLength(SKIRMISH_VIEW.log.length);
  });

  test("puts each line of a live fight under its round, newest first", async () => {
    const { name: monster, attack } = SKIRMISH_VIEW.monster;
    const attackAfter = (round: number) => t("skirmish.log.attack", { round, monster, attack });
    await render(battleLog());
    const [first, second, third] = [1, 2, 3].map((round) => t("skirmish.log.round", { round }));

    await expect.element(log).toBeVisible();
    expect(textsOf(log.getByRole("heading"))).toStrictEqual([third, second, first]);
    await expect.element(part(third ?? "").getByRole("listitem")).toHaveLength(1);
    await expect
      .element(
        part(second ?? "")
          .getByRole("listitem")
          .first(),
      )
      .toMatchTextContent(attackAfter(2));
    await expect
      .element(
        part(first ?? "")
          .getByRole("listitem")
          .first(),
      )
      .toMatchTextContent(attackAfter(1));
  });

  test("has the newest day at its top, and puts each line under its day", async () => {
    await render(battleLog({ view: CORRESPONDENCE_VIEW }));

    await expect
      .element(part("Thu, Dec 17").getByRole("listitem").last())
      .toMatchTextContent("6:12 PM");
    await expect
      .element(part("Fri, Dec 18").getByRole("listitem").last())
      .toMatchTextContent("12:00 AM");
    await expect
      .element(part("Sat, Dec 19").getByRole("listitem").first())
      .toMatchTextContent("9:47 AM");
    expect(textsOf(log.getByRole("heading"))).toStrictEqual([
      "Sat, Dec 19",
      "Fri, Dec 18",
      "Thu, Dec 17",
    ]);
  });

  test("names the day of a log that is all from yesterday", async () => {
    await render(
      battleLog({ view: { ...CORRESPONDENCE_VIEW, log: CORRESPONDENCE_VIEW.log.slice(0, 1) } }),
    );

    await expect.element(part("Thu, Dec 17").getByRole("listitem")).toBeVisible();
  });

  test("uses the reader's time zone for the times and the days", async () => {
    await render(battleLog({ timeZone: "America/New_York", view: CORRESPONDENCE_VIEW }));

    await expect
      .element(part("Fri, Dec 18").getByRole("listitem").first())
      .toMatchTextContent("7:00 PM");
  });

  test("shows each attack on two fighters with the same name", async () => {
    const consoleError = vi.spyOn(console, "error");
    await render(
      battleLog({
        view: {
          ...CORRESPONDENCE_VIEW,
          log: [JUNIPER, { ...REMY, name: JUNIPER.name }].map(({ id, name }) => ({
            kind: "midnight",
            at: ATTACKED_AT,
            fighter: { id, name },
            damage: 10,
            died: false,
          })),
        },
      }),
    );
    const attack = `5:00 AM${t("skirmish.log.midnight", {
      monster: CORRESPONDENCE_VIEW.monster.name,
      target: "other",
      name: JUNIPER.name,
      damage: 10,
    })}`;

    await expect.element(log).toBeVisible();
    expect(textsOf(log.getByRole("listitem"))).toStrictEqual([attack, attack]);
    expect(consoleError).not.toHaveBeenCalled();
  });

  test.for(ENDINGS)("has how $name ended at its top", async ({ view, ending }) => {
    await render(battleLog({ view }));

    await expect.element(log.getByRole("listitem").first()).toMatchTextContent(ending);
  });

  test("is upright when it is empty", async () => {
    await render(battleLog({ view: { ...SKIRMISH_VIEW, log: [] } }));

    await expect
      .element(page.getByText(t("skirmish.log.empty")))
      .toHaveStyle({ fontStyle: "normal" });
  });
});

describe("the log of the stream view", () => {
  const newest = page.getByRole("listitem").first();

  test.for(ENDINGS)("leaves out how $name ended, and fills its place", async ({ view, ending }) => {
    await render(<StreamLog view={view} />);

    await expect.element(newest).toBeVisible();
    await expect.element(page.getByText(ending)).not.toBeInTheDocument();
    const shown = page.getByRole("listitem").getByRole("time").elements();
    expect(shown.map((time) => time.getAttribute("datetime"))).toStrictEqual(
      view.log
        .slice(-5, -1)
        .toReversed()
        .map(({ at }) => new Date(at).toISOString()),
    );
  });

  test("says who killed the monster", async () => {
    await render(<StreamLog view={WON_VIEW} />);

    await expect
      .element(newest)
      .toMatchTextContent(t("skirmish.log.slain", { ...MONSTER, fighter: JUNIPER.name }));
  });
});
