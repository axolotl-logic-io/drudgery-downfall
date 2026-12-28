import { describe, expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import { holdAction } from "#tests/runners/vitest/browser/shared/hold-action-test-kit.ts";
import { renderInSite } from "#tests/runners/vitest/browser/shared/render-in-site-test-kit.tsx";
import {
  FERN,
  SKETCH,
  SKETCH_ID,
} from "#tests/runners/vitest/browser/shared/streak-grimoire-samples.ts";
import { t } from "#tests/shared/site-text.ts";
import { named } from "#tests/shared/stable/named.ts";
import { ratePairAction } from "@/actions/features/priorities/priority-actions.ts";
import { Priorities } from "@/client/features/priorities/priorities.tsx";

const FOX = { ...FERN, id: SKETCH_ID, taskNumber: 2, text: SKETCH };

describe("the Prioritize page", () => {
  test("compares two tasks, and sends the chosen result", async () => {
    const rating = holdAction(vi.mocked(ratePairAction));
    await renderInSite(<Priorities pair={[FERN, FOX]} ranking={[]} />);

    await expect
      .element(page.getByRole(...named("heading", t("priorities.question"))))
      .toBeVisible();

    await page
      .getByRole(...named("button", t("priorities.results.loss")))
      .click();

    await expect(rating.called).resolves.toStrictEqual([
      { first: FERN.id, second: FOX.id, result: "loss" },
    ]);

    rating.answer({ kind: "saved" });
  });

  test("says when there is nothing left to compare", async () => {
    await renderInSite(<Priorities pair={null} ranking={[]} />);

    await expect
      .element(page.getByRole(...named("heading", t("priorities.settled"))))
      .toBeVisible();
    expect(page.getByRole("tab").elements()).toHaveLength(0);
  });
});
