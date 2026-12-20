import { describe, expect, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { render } from "vitest-browser-react";
import { renameGrimoireAction } from "@/actions/grimoires/rename-grimoire-action.ts";
import { GrimoireSettings } from "@/client/features/grimoires/grimoire-settings.tsx";
import { GRIMOIRE_COPY } from "@/shared/presentation/copy/grimoires.ts";
import { named } from "../../support/stable/named.ts";
import { FOX_GRIMOIRE } from "../app/page-fixtures.ts";

function settings(): ReturnType<typeof page.getByRole> {
  return page.getByRole(...named("button", GRIMOIRE_COPY.settings));
}
function field(): ReturnType<typeof page.getByRole> {
  return page.getByRole(...named("textbox", GRIMOIRE_COPY.titleLabel));
}

describe("use_case_rename_grimoire", () => {
  test("saves with Enter and returns focus to the settings gear", {
    tags: ["keyboard-focus"],
  }, async () => {
    vi.mocked(renameGrimoireAction).mockResolvedValue({
      kind: "saved",
      name: "Fox den",
    });
    await render(<GrimoireSettings quest={FOX_GRIMOIRE} />);
    await settings().click();

    await expect.element(field()).toHaveFocus();
    await expect.element(field()).toHaveValue(FOX_GRIMOIRE.name);

    await field().fill("Fox den");
    await userEvent.keyboard("{Enter}");

    await expect.element(settings()).toHaveFocus();
    await expect
      .element(page.getByRole("status"))
      .toHaveTextContent(GRIMOIRE_COPY.titleSaved);

    const [, sent] = vi.mocked(renameGrimoireAction).mock.lastCall ?? [];

    expect(sent?.get("questId")).toBe(FOX_GRIMOIRE.id);
    expect(sent?.get("name")).toBe("Fox den");
  });
});
