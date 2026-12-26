import { describe, expect, test, vi } from "vitest";
import { type Locator, page, userEvent } from "vitest/browser";
import { FOX_GRIMOIRE } from "#tests/runners/vitest/browser/shared/grimoire-samples.ts";
import { holdAction } from "#tests/runners/vitest/browser/shared/hold-action-test-kit.ts";
import {
  fieldState,
  refusedField,
} from "#tests/runners/vitest/browser/shared/refused-field-test-kit.ts";
import { renderInSite } from "#tests/runners/vitest/browser/shared/render-in-site-test-kit.tsx";
import { t } from "#tests/shared/site-text.ts";
import { named } from "#tests/shared/stable/named.ts";
import { changeGrimoireStatusAction } from "@/actions/features/grimoires/grimoire-actions.ts";
import { renameGrimoireAction } from "@/actions/features/grimoires/rename-grimoire-action.ts";
import { GrimoireSettings } from "@/client/features/grimoires/grimoire-settings.tsx";
import { GRIMOIRE_NAME_MAX } from "@/shared/constants/grimoires.ts";

const DROPPED = new TypeError("Failed to fetch");

function settings(): Locator {
  return page.getByRole(...named("button", t("grimoire.settings")));
}
function field(): Locator {
  return page.getByRole(...named("textbox", t("grimoire.nameLabel")));
}

describe("renaming a grimoire", () => {
  test("saves with Enter and returns focus to the settings gear", async () => {
    vi.mocked(renameGrimoireAction).mockResolvedValue({ kind: "saved" });
    await renderInSite(<GrimoireSettings grimoire={FOX_GRIMOIRE} />);
    await settings().click();

    await expect.element(field()).toHaveFocus();
    await expect.element(field()).toHaveValue(FOX_GRIMOIRE.name);

    await field().fill("Fox den");
    await userEvent.keyboard("{Enter}");

    await expect.element(settings()).toHaveFocus();
    await expect
      .element(page.getByRole("status"))
      .toHaveTextContent(t("grimoire.nameSaved"));

    const [sent] = vi.mocked(renameGrimoireAction).mock.lastCall ?? [];

    expect(sent?.get("grimoireId")).toBe(FOX_GRIMOIRE.id);
    expect(sent?.get("name")).toBe("Fox den");
  });

  test("a name over the limit stays in the field, which says how to fix it", async () => {
    const long = "f".repeat(GRIMOIRE_NAME_MAX + 1);
    await renderInSite(<GrimoireSettings grimoire={FOX_GRIMOIRE} />);
    await settings().click();

    await expect
      .element(field())
      .toHaveAccessibleDescription(
        t("forms.characterLimit", { max: GRIMOIRE_NAME_MAX }),
      );

    await field().fill(long);
    await page.getByRole(...named("button", t("grimoire.saveName"))).click();

    await expect
      .poll(() => fieldState(field()))
      .toStrictEqual(
        refusedField(
          long,
          `${t("forms.characterLimit", { max: GRIMOIRE_NAME_MAX })} ${t("grimoireName.nameProblem", { problem: "tooLong", max: GRIMOIRE_NAME_MAX })}`,
        ),
      );
    expect(renameGrimoireAction).not.toHaveBeenCalled();
  });

  test("returns focus to a name that the server refuses", async () => {
    const refusal = "Use a shorter name, of at most 80 characters.";
    const renaming = holdAction(vi.mocked(renameGrimoireAction));
    await renderInSite(<GrimoireSettings grimoire={FOX_GRIMOIRE} />);
    await settings().click();
    await field().fill("Fox den");
    await page.getByRole(...named("button", t("grimoire.saveName"))).click();
    await renaming.called;
    renaming.answer({ kind: "problem", text: refusal });

    await expect
      .element(field())
      .toHaveAccessibleDescription(
        `${t("forms.characterLimit", { max: GRIMOIRE_NAME_MAX })} ${refusal}`,
      );
    await expect.element(field()).toHaveFocus();
    await expect.element(field()).toHaveValue("Fox den");
  });

  test("keeps the draft when the request gets no answer", async () => {
    vi.mocked(renameGrimoireAction).mockRejectedValueOnce(DROPPED);
    await renderInSite(<GrimoireSettings grimoire={FOX_GRIMOIRE} />);
    await settings().click();
    await field().fill("Fox den");
    await page.getByRole(...named("button", t("grimoire.saveName"))).click();

    await expect
      .element(page.getByText(t("grimoire.nameFailed")))
      .toBeVisible();
    await expect.element(field()).toHaveValue("Fox den");
    await expect.element(field()).toHaveFocus();
  });
});

describe("deleting and restoring a grimoire", () => {
  describe.for([
    {
      status: "active",
      open: (): Promise<void> => settings().click(),
      button: t("grimoireStatus.delete"),
      saved: t("grimoireStatus.deleted"),
    },
    {
      status: "deleted",
      open: (): Promise<void> => Promise.resolve(),
      button: t("grimoireStatus.restore"),
      saved: t("grimoireStatus.restored"),
    },
  ] as const)("$button", ({ status, open, button, saved }) => {
    async function change(): Promise<void> {
      await renderInSite(
        <GrimoireSettings grimoire={{ ...FOX_GRIMOIRE, status }} />,
      );
      await open();
      await page.getByRole(...named("button", button)).click();
    }

    test("announces that it is done", async () => {
      vi.mocked(changeGrimoireStatusAction).mockResolvedValueOnce({
        kind: "saved",
      });
      await change();

      await expect
        .element(page.getByRole("status").filter({ hasText: saved }))
        .toBeVisible();
    });

    test("says so when it gets no answer", async () => {
      vi.mocked(changeGrimoireStatusAction).mockRejectedValueOnce(DROPPED);
      await change();

      await expect
        .element(page.getByRole("alert"))
        .toHaveTextContent(t("grimoireStatus.failed"));
    });
  });

  test("the dialog can't be closed while the grimoire is deleted", async () => {
    const deleting = holdAction(vi.mocked(changeGrimoireStatusAction));
    await renderInSite(<GrimoireSettings grimoire={FOX_GRIMOIRE} />);
    await settings().click();
    await page
      .getByRole(...named("button", t("grimoireStatus.delete")))
      .click();
    await deleting.called;

    await expect
      .element(page.getByRole(...named("button", t("grimoire.closeSettings"))))
      .toBeDisabled();

    deleting.answer({ kind: "saved" });

    await expect.element(field()).not.toBeInTheDocument();
  });

  test("a refused deletion keeps focus on its button", async () => {
    const deleting = holdAction(vi.mocked(changeGrimoireStatusAction));
    await renderInSite(<GrimoireSettings grimoire={FOX_GRIMOIRE} />);
    await settings().click();
    const button = page.getByRole(
      ...named("button", t("grimoireStatus.delete")),
    );
    await button.click();
    await deleting.called;

    await expect.element(button).toHaveAttribute("aria-busy", "true");

    deleting.answer({ kind: "problem", text: t("grimoireStatus.failed") });

    await expect
      .element(page.getByRole("alert"))
      .toHaveTextContent(t("grimoireStatus.failed"));
    await expect.element(button).toHaveFocus();
  });
});
