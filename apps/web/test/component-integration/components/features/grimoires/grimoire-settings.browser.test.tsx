import { describe, expect, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { render } from "vitest-browser-react";
import { changeGrimoireStatusAction } from "@/actions/features/grimoires/grimoire-actions.ts";
import { renameGrimoireAction } from "@/actions/features/grimoires/rename-grimoire-action.ts";
import { GrimoireSettings } from "@/components/features/grimoires/grimoire-settings.tsx";
import { GRIMOIRE_NAME_MAX } from "@/constants/features/grimoires/grimoires.ts";
import { GRIMOIRE_STATUS_COPY } from "@/copy/features/grimoires/grimoire-status.ts";
import {
  GRIMOIRE_COPY,
  GRIMOIRES_COPY,
} from "@/copy/features/grimoires/grimoires.ts";
import { PASSAGES_COPY } from "@/copy/features/passages/passages.ts";
import { holdAction } from "../../../../support/hold-action-test-kit.ts";
import { named } from "../../../../support/stable/named.ts";
import { FOX_GRIMOIRE } from "../../../app/page-fixtures.ts";

const DROPPED = new TypeError("Failed to fetch");

function settings(): ReturnType<typeof page.getByRole> {
  return page.getByRole(...named("button", GRIMOIRE_COPY.settings));
}
function field(): ReturnType<typeof page.getByRole> {
  return page.getByRole(...named("textbox", GRIMOIRE_COPY.titleLabel));
}

describe("renaming a grimoire", () => {
  test("saves with Enter and returns focus to the settings gear", {
    tags: ["keyboard-focus"],
  }, async () => {
    vi.mocked(renameGrimoireAction).mockResolvedValue({
      kind: "saved",
      name: "Fox den",
    });
    await render(<GrimoireSettings grimoire={FOX_GRIMOIRE} />);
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

    expect(sent?.get("grimoireId")).toBe(FOX_GRIMOIRE.id);
    expect(sent?.get("name")).toBe("Fox den");
  });

  test("a name over the limit stays in the field, which says how to fix it", async () => {
    vi.mocked(renameGrimoireAction).mockReset();
    const long = "f".repeat(GRIMOIRE_NAME_MAX + 1);
    await render(<GrimoireSettings grimoire={FOX_GRIMOIRE} />);
    await settings().click();

    await expect
      .element(field())
      .toHaveAccessibleDescription(GRIMOIRES_COPY.nameHint);

    await field().fill(long);
    await page.getByRole(...named("button", GRIMOIRE_COPY.saveTitle)).click();

    await expect
      .element(field())
      .toHaveAccessibleDescription(
        `${GRIMOIRES_COPY.nameHint} ${GRIMOIRES_COPY.nameTooLong(GRIMOIRE_NAME_MAX)}`,
      );
    await expect.element(field()).toBeInvalid();
    await expect.element(field()).toHaveValue(long);
    await expect.element(field()).toHaveFocus();
    expect(renameGrimoireAction).not.toHaveBeenCalled();
  });

  test("returns focus to a name that the server refuses", {
    tags: ["keyboard-focus"],
  }, async () => {
    const refusal = GRIMOIRES_COPY.nameTooLong(GRIMOIRE_NAME_MAX);
    const renaming = holdAction(vi.mocked(renameGrimoireAction));
    await render(<GrimoireSettings grimoire={FOX_GRIMOIRE} />);
    await settings().click();
    await field().fill("Fox den");
    await page.getByRole(...named("button", GRIMOIRE_COPY.saveTitle)).click();
    await renaming.called;
    renaming.answer({ kind: "invalid", message: refusal });

    await expect
      .element(field())
      .toHaveAccessibleDescription(`${GRIMOIRES_COPY.nameHint} ${refusal}`);
    await expect.element(field()).toHaveFocus();
    await expect.element(field()).toHaveValue("Fox den");
  });

  test("keeps the draft when the request gets no answer", async () => {
    vi.mocked(renameGrimoireAction).mockRejectedValueOnce(DROPPED);
    await render(<GrimoireSettings grimoire={FOX_GRIMOIRE} />);
    await settings().click();
    await field().fill("Fox den");
    await page.getByRole(...named("button", GRIMOIRE_COPY.saveTitle)).click();

    await expect
      .element(page.getByText(PASSAGES_COPY.saveFailed))
      .toBeVisible();
    await expect.element(field()).toHaveValue("Fox den");
    await expect.element(field()).toHaveFocus();
  });
});

describe("deleting and restoring a grimoire", () => {
  test.each([
    {
      status: "active",
      open: (): Promise<void> => settings().click(),
      button: GRIMOIRE_STATUS_COPY.delete,
      saved: GRIMOIRE_STATUS_COPY.deleted,
    },
    {
      status: "deleted",
      open: (): Promise<void> => Promise.resolve(),
      button: GRIMOIRE_STATUS_COPY.restore,
      saved: GRIMOIRE_STATUS_COPY.restored,
    },
  ] as const)("announces: $saved", async ({ status, open, button, saved }) => {
    vi.mocked(changeGrimoireStatusAction).mockResolvedValueOnce({
      kind: "saved",
    });
    await render(<GrimoireSettings grimoire={{ ...FOX_GRIMOIRE, status }} />);
    await open();
    await page.getByRole(...named("button", button)).click();

    await expect
      .element(page.getByRole("status").filter({ hasText: saved }))
      .toBeVisible();
  });

  test("the dialog stays open while the grimoire is deleted", async () => {
    const deleting = holdAction(vi.mocked(changeGrimoireStatusAction));
    await render(<GrimoireSettings grimoire={FOX_GRIMOIRE} />);
    await settings().click();
    await page
      .getByRole(...named("button", GRIMOIRE_STATUS_COPY.delete))
      .click();
    await deleting.called;

    await userEvent.keyboard("{Escape}");

    await expect.element(field()).toBeVisible();

    deleting.answer({ kind: "saved" });

    await expect.element(field()).not.toBeInTheDocument();
  });

  test("a refused deletion keeps focus on its button", {
    tags: ["keyboard-focus"],
  }, async () => {
    const deleting = holdAction(vi.mocked(changeGrimoireStatusAction));
    await render(<GrimoireSettings grimoire={FOX_GRIMOIRE} />);
    await settings().click();
    const button = page.getByRole(
      ...named("button", GRIMOIRE_STATUS_COPY.delete),
    );
    await button.click();
    await deleting.called;

    await expect.element(button).toHaveAttribute("aria-busy", "true");

    deleting.answer({ kind: "problem", text: GRIMOIRE_STATUS_COPY.failed });

    await expect
      .element(page.getByRole("alert"))
      .toHaveTextContent(GRIMOIRE_STATUS_COPY.failed);
    await expect.element(button).toHaveFocus();
  });

  test("says so when deleting gets no answer", async () => {
    vi.mocked(changeGrimoireStatusAction).mockRejectedValueOnce(DROPPED);
    await render(<GrimoireSettings grimoire={FOX_GRIMOIRE} />);
    await settings().click();
    await page
      .getByRole(...named("button", GRIMOIRE_STATUS_COPY.delete))
      .click();

    await expect
      .element(page.getByRole("alert"))
      .toHaveTextContent(GRIMOIRE_STATUS_COPY.failed);
  });

  test("says so when restoring gets no answer", async () => {
    vi.mocked(changeGrimoireStatusAction).mockRejectedValueOnce(DROPPED);
    await render(
      <GrimoireSettings grimoire={{ ...FOX_GRIMOIRE, status: "deleted" }} />,
    );
    await page
      .getByRole(...named("button", GRIMOIRE_STATUS_COPY.restore))
      .click();

    await expect
      .element(page.getByRole("alert"))
      .toHaveTextContent(GRIMOIRE_STATUS_COPY.failed);
  });
});
