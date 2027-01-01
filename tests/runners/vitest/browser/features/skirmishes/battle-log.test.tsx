import type { ComponentProps, JSX } from "react";
import { describe, expect, test, vi } from "vitest";
import { type Locator, page } from "vitest/browser";
import {
  CORRESPONDENCE_VIEW,
  JUNIPER,
  MARLOW,
  REMY,
  SKIRMISH_VIEW,
} from "#storybook/shared/skirmishes.ts";
import { render } from "#tests/runners/vitest/browser/shared/render-with-text-test-kit.tsx";
import { t } from "#tests/shared/site-text.ts";
import { named } from "#tests/shared/stable/named.ts";
import { BattleLog } from "@/web/features/skirmishes/battle-log.tsx";

const ATTACKED_AT = Date.parse("2026-12-19T05:00:00Z");

function battleLog(props: Partial<ComponentProps<typeof BattleLog>> = {}): JSX.Element {
  return <BattleLog own={MARLOW.id} timeZone="UTC" view={SKIRMISH_VIEW} {...props} />;
}

const log = page.getByRole(...named("log", t("skirmish.widgets.log.name")));

function day(name: string): Locator {
  return log.getByRole(...named("list", name));
}

function textsOf(rows: Locator): readonly (string | null)[] {
  return rows.elements().map(({ textContent }) => textContent);
}

describe("the battle log", () => {
  test("gives each line its time, and no day while every line is from today", async () => {
    await render(battleLog());
    const first = log.getByRole("listitem").first();

    await expect.element(first.getByRole("time")).toHaveTextContent("1:00 PM");
    await expect
      .element(first.getByRole("time"))
      .toHaveAttribute("datetime", "2026-12-19T13:00:00.000Z");
    await expect
      .element(first)
      .toMatchTextContent(t("skirmish.log.began", { monster: SKIRMISH_VIEW.monster.name }));
    expect(log.getByRole("time").elements()).toHaveLength(SKIRMISH_VIEW.log.length);
  });

  test("puts each line under its day once the log goes back before today", async () => {
    await render(battleLog({ view: CORRESPONDENCE_VIEW }));

    await expect
      .element(day("Thu, Dec 17").getByRole("listitem").first())
      .toMatchTextContent("6:12 PM");
    await expect
      .element(day("Fri, Dec 18").getByRole("listitem").first())
      .toMatchTextContent("12:00 AM");
    await expect
      .element(day("Sat, Dec 19").getByRole("listitem").last())
      .toMatchTextContent("9:47 AM");
  });

  test("names the day of a log that is all from yesterday", async () => {
    await render(
      battleLog({ view: { ...CORRESPONDENCE_VIEW, log: CORRESPONDENCE_VIEW.log.slice(0, 1) } }),
    );

    await expect.element(day("Thu, Dec 17").getByRole("listitem")).toBeVisible();
  });

  test("uses the reader's time zone for the times and the days", async () => {
    await render(battleLog({ timeZone: "America/New_York", view: CORRESPONDENCE_VIEW }));

    await expect
      .element(day("Fri, Dec 18").getByRole("listitem").last())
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

  test("opens on its newest line", async () => {
    await render(battleLog({ view: CORRESPONDENCE_VIEW }));

    await expect.element(log.getByRole("listitem").last()).toBeInViewport({ ratio: 1 });
    await expect.element(log.getByRole("listitem").first()).not.toBeInViewport();
  });

  test("is upright when it is empty", async () => {
    await render(battleLog({ view: { ...SKIRMISH_VIEW, log: [] } }));

    await expect
      .element(page.getByText(t("skirmish.log.empty")))
      .toHaveStyle({ fontStyle: "normal" });
  });
});
