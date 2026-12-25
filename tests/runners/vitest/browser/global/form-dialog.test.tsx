import type { JSX } from "react";
import { describe, expect, test, vi } from "vitest";
import { type Locator, page, userEvent } from "vitest/browser";
import { render } from "vitest-browser-react";
import { named } from "#tests/shared/stable/named.ts";
import { Button } from "@/components/base/button.tsx";
import { SelectField } from "@/components/base/field.tsx";
import { FormDialog } from "@/components/base/form-dialog.tsx";
import { SearchField } from "@/components/base/search-field.tsx";

const OPEN = "Cite";
const CLOSE = "Close";
const SEARCH = "Search references";
const CADENCE = "Cadence";
const DAILY = "Every day";

const changeOpen = vi.fn<(isOpen: boolean) => void>();

function dialog(): Locator {
  return page.getByRole("dialog");
}

async function openDialog(
  content?: JSX.Element,
  isSaving = false,
): Promise<void> {
  await render(
    <FormDialog
      closeDisabled={isSaving}
      closeLabel={CLOSE}
      onOpenChange={changeOpen}
      title="Cite a reference"
      trigger={<Button>{OPEN}</Button>}
    >
      {content}
    </FormDialog>,
  );
  await page.getByRole(...named("button", OPEN)).click();
  await dialog().findElement();
  changeOpen.mockClear();
}

async function pressEscape(): Promise<void> {
  await userEvent.keyboard("{Escape}");
}

// Clicks the page's corner, which the dialog's shade covers.
async function pressOutside(): Promise<void> {
  await userEvent.click(document.documentElement, {
    force: true,
    position: { x: 1, y: 1 },
  });
}

const DISMISSALS = [
  { way: "Escape", dismiss: pressEscape },
  { way: "a click outside", dismiss: pressOutside },
] as const;

describe("a dialog with a form", () => {
  test.for(DISMISSALS)("$way closes it", async ({ dismiss }) => {
    await openDialog();
    await dismiss();

    await expect.element(dialog()).not.toBeInTheDocument();
  });

  test.for(DISMISSALS)(
    "$way leaves it open while Close is disabled",
    async ({ dismiss }) => {
      await openDialog(undefined, true);

      await expect
        .element(page.getByRole(...named("button", CLOSE)))
        .toBeDisabled();

      await dismiss();

      expect(changeOpen).not.toHaveBeenCalled();
      await expect.element(dialog()).toBeVisible();
    },
  );

  test("a filled search takes Escape, to clear itself", async () => {
    const changeSearch = vi.fn<(value: string) => void>();
    await openDialog(
      <SearchField label={SEARCH} onValueChange={changeSearch} value="barry" />,
    );
    await page.getByRole(...named("searchbox", SEARCH)).click();
    await pressEscape();

    expect(changeSearch).toHaveBeenCalledExactlyOnceWith("");
    expect(changeOpen).not.toHaveBeenCalled();
    await expect.element(dialog()).toBeVisible();
  });

  test("an open list of options takes the first Escape, which closes it", async () => {
    await openDialog(
      <SelectField
        label={CADENCE}
        options={[{ value: "daily", label: DAILY }]}
      />,
    );
    await page.getByRole(...named("combobox", CADENCE)).click();
    const option = page.getByRole(...named("option", DAILY));

    await expect.element(option).toBeVisible();

    await pressEscape();

    await expect.element(option).not.toBeInTheDocument();
    expect(changeOpen).not.toHaveBeenCalled();

    await pressEscape();

    await expect.element(dialog()).not.toBeInTheDocument();
  });
});
