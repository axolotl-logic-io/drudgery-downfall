import { RedirectType, redirect } from "next/navigation";
import { expect, test, vi } from "vitest";
import { type Locator, page, userEvent } from "vitest/browser";
import { FOX_GRIMOIRE } from "#tests/runners/vitest/browser/shared/grimoire-samples.ts";
import {
  fieldState,
  refusedField,
} from "#tests/runners/vitest/browser/shared/refused-field-test-kit.ts";
import { render } from "#tests/runners/vitest/browser/shared/render-with-text-test-kit.tsx";
import { usePathname } from "#tests/runners/vitest/shared/router-test-kit.ts";
import { t } from "#tests/shared/site-text.ts";
import { named } from "#tests/shared/stable/named.ts";
import { startGrimoireAction } from "@/actions/features/grimoires/grimoire-actions.ts";
import { NewGrimoire } from "@/client/features/grimoires/new-grimoire.tsx";
import { PassageArrival } from "@/client/features/passages/passage-arrival.tsx";
import { GRIMOIRE_NAME_MAX } from "@/shared/constants/grimoires.ts";
import { GRIMOIRES_PATH, SIGN_IN_PATH } from "@/shared/constants/routes.ts";
import { grimoirePath } from "@/shared/features/grimoires/grimoire-path.ts";

const NEW_PASSAGE = t("grimoireOverview.allPassages.newPassage");
const STARTED = grimoirePath(FOX_GRIMOIRE.id);

function name(): Locator {
  return page.getByRole(...named("textbox", t("newGrimoire.nameLabel")));
}

test("a refused name is explained on its field, before and after sending it", async () => {
  const problem = "Keep the grimoire name on one line.";
  vi.mocked(startGrimoireAction).mockResolvedValue({
    kind: "problem",
    text: problem,
    field: "name",
  });
  await render(<NewGrimoire />);
  await page.getByRole("button").click();

  await name().fill("   ");
  await userEvent.keyboard("{Enter}");

  await expect.element(name()).toHaveAccessibleDescription(
    expect.stringContaining(
      t("grimoireName.nameProblem", {
        problem: "missing",
        max: GRIMOIRE_NAME_MAX,
      }),
    ),
  );
  await expect.element(name()).toHaveFocus();
  expect(startGrimoireAction).not.toHaveBeenCalled();

  await name().fill("Fox den");
  await userEvent.keyboard("{Enter}");

  await expect
    .element(name())
    .toHaveAccessibleDescription(expect.stringContaining(problem));
  await expect.element(name()).toHaveValue("Fox den");
});

test("a name over the limit stays in the field, which says how to fix it", async () => {
  const long = "f".repeat(GRIMOIRE_NAME_MAX + 1);
  await render(<NewGrimoire />);
  await page.getByRole("button").click();

  await expect
    .element(name())
    .toHaveAccessibleDescription(
      t("forms.characterLimit", { max: GRIMOIRE_NAME_MAX }),
    );

  await name().fill(long);
  await page.getByRole(...named("button", t("newGrimoire.start"))).click();

  await expect
    .poll(() => fieldState(name()))
    .toStrictEqual(
      refusedField(
        long,
        `${t("forms.characterLimit", { max: GRIMOIRE_NAME_MAX })} ${t("grimoireName.nameProblem", { problem: "tooLong", max: GRIMOIRE_NAME_MAX })}`,
      ),
    );
  expect(startGrimoireAction).not.toHaveBeenCalled();
});

async function startThenRedirect(path: string): Promise<void> {
  vi.mocked(startGrimoireAction).mockImplementationOnce(() =>
    redirect(path, RedirectType.push),
  );
  await render(<NewGrimoire />);
  await page.getByRole("button").click();
  await name().fill("Fox den");
  await userEvent.keyboard("{Enter}");
}

function newGrimoire(): Locator {
  return page.getByRole(...named("button", t("newGrimoire.open")));
}

async function openGrimoire(): Promise<Locator> {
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

test("the page of a grimoire just started focuses New passage", async () => {
  await startThenRedirect(STARTED);

  await expect.element(newGrimoire()).toBeEnabled();

  const newPassage = await openGrimoire();

  await expect.element(newPassage).toHaveFocus();
});

test("the page being left does not use up the focus meant for the next page", async () => {
  await startThenRedirect(STARTED);

  await expect.element(newGrimoire()).toBeEnabled();

  usePathname.mockReturnValue(GRIMOIRES_PATH);
  await render(<PassageArrival />);

  const newPassage = await openGrimoire();

  await expect.element(newPassage).toHaveFocus();
});

test("a redirect to sign in leaves focus alone on the next grimoire opened", async () => {
  await startThenRedirect(`${SIGN_IN_PATH}?next=%2Fgrimoires`);

  await expect.element(newGrimoire()).toBeEnabled();

  const newPassage = await openGrimoire();

  await expect.element(newPassage).toBeVisible();
  await expect.element(newPassage).not.toHaveFocus();
});
