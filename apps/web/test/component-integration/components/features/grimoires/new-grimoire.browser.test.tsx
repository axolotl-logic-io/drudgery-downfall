import { expect, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { render } from "vitest-browser-react";
import { startGrimoireAction } from "@/actions/features/grimoires/grimoire-actions.ts";
import { NewGrimoire } from "@/components/features/grimoires/new-grimoire.tsx";
import { GRIMOIRE_NAME_MAX } from "@/constants/features/grimoires/grimoires.ts";
import {
  GRIMOIRES_COPY,
  NEW_GRIMOIRE_COPY,
} from "@/copy/features/grimoires/grimoires.ts";
import { named } from "../../../../support/stable/named.ts";

function name(): ReturnType<typeof page.getByRole> {
  return page.getByRole(...named("textbox", NEW_GRIMOIRE_COPY.nameLabel));
}

test("a refused name is explained on its field, before and after sending it", async () => {
  const problem = "Keep the grimoire name on one line.";
  vi.mocked(startGrimoireAction)
    .mockReset()
    .mockResolvedValue({ kind: "problem", text: problem, field: "name" });
  await render(<NewGrimoire />);
  await page.getByRole("button").click();

  await name().fill("   ");
  await userEvent.keyboard("{Enter}");

  await expect
    .element(name())
    .toHaveAccessibleDescription(
      expect.stringContaining(GRIMOIRES_COPY.needsName),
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
  vi.mocked(startGrimoireAction).mockReset();
  const long = "f".repeat(GRIMOIRE_NAME_MAX + 1);
  await render(<NewGrimoire />);
  await page.getByRole("button").click();

  await expect
    .element(name())
    .toHaveAccessibleDescription(GRIMOIRES_COPY.nameHint);

  await name().fill(long);
  await page.getByRole(...named("button", NEW_GRIMOIRE_COPY.start)).click();

  await expect
    .element(name())
    .toHaveAccessibleDescription(
      `${GRIMOIRES_COPY.nameHint} ${GRIMOIRES_COPY.nameTooLong(GRIMOIRE_NAME_MAX)}`,
    );
  await expect.element(name()).toBeInvalid();
  await expect.element(name()).toHaveValue(long);
  await expect.element(name()).toHaveFocus();
  expect(startGrimoireAction).not.toHaveBeenCalled();
});
