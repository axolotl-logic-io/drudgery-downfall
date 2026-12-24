import { expect, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { render } from "vitest-browser-react";
import { startGrimoireAction } from "@/actions/features/grimoires/grimoire-actions.ts";
import { NewGrimoire } from "@/components/features/grimoires/new-grimoire.tsx";
import {
  GRIMOIRES_COPY,
  NEW_GRIMOIRE_COPY,
} from "@/copy/features/grimoires/grimoires.ts";
import { named } from "../../../../../shared/stable/named.ts";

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
