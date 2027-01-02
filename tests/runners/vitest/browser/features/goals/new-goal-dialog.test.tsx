import { RedirectType, redirect } from "next/navigation";
import type { JSX } from "react";
import { expect, test, vi } from "vitest";
import { type Locator, page, userEvent } from "vitest/browser";
import { FOX_GOAL } from "#tests/runners/vitest/browser/shared/goal-samples.ts";
import {
  fieldState,
  refusedField,
} from "#tests/runners/vitest/browser/shared/refused-field-test-kit.ts";
import {
  errorPassedOn,
  renderInSite,
} from "#tests/runners/vitest/browser/shared/render-in-site-test-kit.tsx";
import { render } from "#tests/runners/vitest/browser/shared/render-with-text-test-kit.tsx";
import { boxOf } from "#tests/runners/vitest/browser/shared/stable/browser.ts";
import { usePathname } from "#tests/runners/vitest/shared/router-test-kit.ts";
import { t } from "#tests/shared/site-text.ts";
import { named } from "#tests/shared/stable/named.ts";
import { startGoalAction } from "@/actions/features/goals/goal-actions.ts";
import { ACTIVE_GOALS_MAX, GOAL_NAME_MAX } from "@/shared/constants/goals.ts";
import { GOALS_PATH, SIGN_IN_PATH } from "@/shared/constants/routes.ts";
import { goalPath } from "@/shared/features/goals/goal-path.ts";
import { Button } from "@/web/base/button.tsx";
import { NewGoalDialog } from "@/web/features/goals/new-goal-dialog.tsx";
import { PassageArrival } from "@/web/features/passages/passage-arrival.tsx";

const NEW_PASSAGE = t("goalOverview.allPassages.newPassage");
const WHY = "Foxes need homes.";
const STARTED = goalPath(FOX_GOAL.id);

function name(): Locator {
  return page.getByRole(...named("textbox", t("newGoal.nameLabel")));
}

function why(): Locator {
  return page.getByRole(...named("textbox", t("goalWhy.label")));
}

function newGoal(active = 2): JSX.Element {
  return <NewGoalDialog active={active} trigger={<Button>{t("newGoal.open")}</Button>} />;
}

function opener(): Locator {
  return page.getByRole(...named("button", t("newGoal.open")));
}

async function openForm(): Promise<void> {
  await renderInSite(newGoal());
  await opener().click();
}

async function fillGoal(): Promise<void> {
  await why().fill(WHY);
  await name().fill("Fox den");
  await userEvent.keyboard("{Enter}");
}

test("the button opens an empty form, and has focus again after Cancel", async () => {
  await openForm();

  await expect.element(name()).toHaveFocus();

  await name().fill("Fox den");
  await page.getByRole(...named("button", t("newGoal.cancel"))).click();

  await expect.element(name()).not.toBeInTheDocument();
  await expect.element(opener()).toHaveFocus();

  await opener().click();

  await expect.element(name()).toHaveValue("");
});

test("a refused name is explained on its field, before and after sending it", async () => {
  const problem = "Keep the goal name on one line.";
  vi.mocked(startGoalAction).mockResolvedValue({
    kind: "problem",
    text: problem,
    field: "name",
  });
  await openForm();
  await name().fill("   ");
  await userEvent.keyboard("{Enter}");

  await expect.element(name()).toHaveAccessibleDescription(
    expect.stringContaining(
      t("goalName.nameProblem", {
        problem: "missing",
        max: GOAL_NAME_MAX,
      }),
    ),
  );
  await expect.element(name()).toHaveFocus();
  expect(startGoalAction).not.toHaveBeenCalled();

  await fillGoal();

  await expect.element(name()).toHaveAccessibleDescription(expect.stringContaining(problem));
  await expect.element(name()).toHaveValue("Fox den");
});

test("a name over the limit stays in the field, which says how to fix it", async () => {
  const long = "f".repeat(GOAL_NAME_MAX + 1);
  await openForm();
  await expect
    .element(name())
    .toHaveAccessibleDescription(t("forms.characterLimit", { max: GOAL_NAME_MAX }));

  await name().fill(long);
  await page.getByRole(...named("button", t("newGoal.start"))).click();

  await expect
    .poll(() => fieldState(name()))
    .toStrictEqual(
      refusedField(
        long,
        `${t("forms.characterLimit", { max: GOAL_NAME_MAX })} ${t("goalName.nameProblem", { problem: "tooLong", max: GOAL_NAME_MAX })}`,
      ),
    );
  expect(startGoalAction).not.toHaveBeenCalled();
});

test("a goal without a why isn't sent", async () => {
  await openForm();
  await name().fill("Fox den");
  await userEvent.keyboard("{Enter}");

  await expect.element(why()).toHaveAccessibleDescription(t("goalWhy.missing"));
  await expect.element(why()).toHaveFocus();
  expect(startGoalAction).not.toHaveBeenCalled();
});

test("a refusal that isn't about a field is a notification, and moves nothing", async () => {
  const text = t("goalStatus.limited", { max: ACTIVE_GOALS_MAX });
  vi.mocked(startGoalAction).mockResolvedValue({ kind: "problem", text });
  await openForm();
  const start = page.getByRole(...named("button", t("newGoal.start")));
  const before = await boxOf(start);
  await fillGoal();

  await expect.element(page.getByRole("alert")).toHaveTextContent(text);
  await expect.element(why()).toHaveValue(WHY);
  await expect(boxOf(start)).resolves.toStrictEqual(before);
});

test("with five active goals, a notice takes the place of the form", async () => {
  await renderInSite(newGoal(ACTIVE_GOALS_MAX));
  await opener().click();

  await expect
    .element(page.getByText(t("goalStatus.limited", { max: ACTIVE_GOALS_MAX }), { exact: false }))
    .toBeVisible();
  await expect.element(name()).not.toBeInTheDocument();
});

async function startThenRedirect(path: string): Promise<void> {
  vi.mocked(startGoalAction).mockImplementationOnce(() => redirect(path, RedirectType.push));
  await errorPassedOn(newGoal(), async () => {
    await opener().click();
    await fillGoal();
  });
}

async function openGoal(): Promise<Locator> {
  usePathname.mockReturnValue(STARTED);
  await render(
    <>
      <button type="button" data-new-passage={true}>
        {NEW_PASSAGE}
      </button>
      <PassageArrival />
    </>,
  );
  return page.getByRole(...named("button", NEW_PASSAGE));
}

test("the page of a goal just started focuses New passage", async () => {
  await startThenRedirect(STARTED);

  const newPassage = await openGoal();

  await expect.element(newPassage).toHaveFocus();
});

test("the page being left does not use up the focus meant for the next page", async () => {
  await startThenRedirect(STARTED);

  usePathname.mockReturnValue(GOALS_PATH);
  await render(<PassageArrival />);

  const newPassage = await openGoal();

  await expect.element(newPassage).toHaveFocus();
});

test("a redirect to sign in leaves focus alone on the next goal opened", async () => {
  await startThenRedirect(`${SIGN_IN_PATH}?next=%2Fgoals`);

  const newPassage = await openGoal();

  await expect.element(newPassage).toBeVisible();
  await expect.element(newPassage).not.toHaveFocus();
});
