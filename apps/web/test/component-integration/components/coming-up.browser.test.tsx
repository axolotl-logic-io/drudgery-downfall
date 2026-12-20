// "use_case_home_prophecies" in use-cases/home.md, in the browser: Home's Coming
// up shows the dates it is given in their order, each with its leaf, its
// text, how far off it is and its quest's name, which links to the quest,
// with today's dates washed and bold; or, with none, how to make a Dates
// list. Which dates come up, and in what order, is the server tests'. Today
// is the issue's Background's, Monday 30 November 2026.
// "use_case_home_add_prophecy": the add row's dialog, closed unsaved, refusing
// a date the list has, and refused by the server. Adding one is the
// acceptance tests'.

import { beforeEach, describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-react";
import { ComingUp } from "@/server/views/home/coming-up.tsx";
import type {
  ComingDate,
  PropheciesPassages,
} from "@/shared/contracts/passages/dates.ts";
import { PASSAGE_ID } from "@/shared/domain/passages/passage.ts";
import { SPELL_ID } from "@/shared/domain/passages/spell.ts";
import { DATES_COPY } from "@/shared/presentation/copy/dates.ts";
import { dayWords } from "@/shared/presentation/dates/date-words.ts";
import { grimoireIdFixture } from "../../support/id-fixtures.ts";
import { matching } from "../../support/matchers.mts";
import { PHONE_VIEWPORT, setViewport } from "../../support/stable/browser.ts";
import { named } from "../../support/stable/named.ts";
import { applyTheme } from "../themes/theme-test-kit.ts";

const TODAY = "2026-11-30";
const THESIS = {
  id: grimoireIdFixture("5d2a8c4e-1b7f-4e3a-9c6d-8f0b2e4a6c1d"),
  name: "Thesis",
};
const LIFE = {
  id: grimoireIdFixture("7e4c1a9b-3d5f-4b8e-a2c6-0d9f1b3e5a7c"),
  name: "Life",
};
const DEADLINES = PASSAGE_ID.parse("2f6b9d1e-4c8a-4e7b-b3d5-1a9c7e2f4b6d");

function coming(
  text: string,
  day: string,
  quest: ComingDate["quest"] = THESIS,
): ComingDate {
  return {
    id: SPELL_ID.parse(crypto.randomUUID()),
    listId: DEADLINES,
    text,
    day,
    today: TODAY,
    quest,
  };
}

const ADVISOR = coming("Advisor check-in", TODAY);
const ABSTRACT = coming("Conference abstract due", "2026-12-03");
const BIRTHDAY = coming("Mom's birthday", "2026-12-12", LIFE);
const GRANT = coming("Grant deadline", "2027-01-15");
const DATES: readonly ComingDate[] = [ADVISOR, ABSTRACT, BIRTHDAY, GRANT];

const NO_PASSAGES: PropheciesPassages = {
  choices: [],
  defaultPassage: undefined,
};

const timeline = page.getByRole(...named("list", DATES_COPY.home.heading));

function row({
  text,
  day,
  today,
  quest,
}: ComingDate): ReturnType<typeof page.getByRole> {
  return timeline.getByRole(
    ...named(
      "listitem",
      DATES_COPY.home.row(text, dayWords(day, today).name, quest.name),
    ),
  );
}

describe("Coming up", () => {
  beforeEach(async () => {
    applyTheme();
    await setViewport(PHONE_VIEWPORT);
  });

  describe("use_case_home_prophecies", () => {
    test("shows dates in day order on Coming up, with a leaf, countdown and quest link for each date", async () => {
      await render(<ComingUp dates={DATES} passages={NO_PASSAGES} />);

      await expect
        .poll(() =>
          timeline
            .getByRole("listitem")
            .elements()
            .map((each) => each.textContent),
        )
        .toStrictEqual(
          DATES.map(({ text }) => matching.stringContaining(text)),
        );

      await expect
        .element(row(ABSTRACT))
        .toMatchTextContent("in 3 days · Thesis");
      await expect
        .element(row(BIRTHDAY))
        .toMatchTextContent("in 12 days · Life");
      await expect
        .element(row(GRANT))
        .toMatchTextContent("in 7 weeks · Thesis");

      const leaf = row(ABSTRACT).getByRole(
        ...named("img", "Thursday 3 December 2026"),
      );

      await expect.element(leaf).toHaveTextContent("Dec 3");
      await expect
        .element(row(BIRTHDAY).getByRole(...named("link", LIFE.name)))
        .toHaveAttribute("href", `/grimoires/${LIFE.id}`);
      await expect
        .element(row(GRANT).getByRole(...named("link", THESIS.name)))
        .toHaveAttribute("href", `/grimoires/${THESIS.id}`);
    });
  });
});
