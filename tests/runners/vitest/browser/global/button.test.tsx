import type { SubmitEvent } from "react";
import { afterEach, describe, expect, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { render } from "vitest-browser-react";
import {
  nextRenderingUpdate,
  reduceMotion,
  tabForward,
} from "#tests/runners/vitest/browser/shared/stable/browser.ts";
import { named } from "#tests/shared/stable/named.ts";
import { Button } from "@/components/base/button.tsx";
import { FormDialog } from "@/components/base/form-dialog.tsx";

const NAME = "Save changes";

describe("a busy button", () => {
  test("a busy button keeps its focus, and a second press can't repeat its work", async () => {
    const press = vi.fn<() => void>();
    const screen = await render(<Button onClick={press}>{NAME}</Button>);
    await tabForward();
    await screen.rerender(
      <Button busy={true} onClick={press}>
        {NAME}
      </Button>,
    );
    const button = page.getByRole(...named("button", NAME));
    await nextRenderingUpdate();

    await expect.element(button).toBeDisabled();
    await expect.element(button).toHaveFocus();

    await button.click({ force: true });
    await userEvent.keyboard("{Enter}");

    expect(press).not.toHaveBeenCalled();
  });

  test("a busy submit button doesn't submit its form again", async () => {
    const submit = vi.fn<(event: SubmitEvent) => void>((event) => {
      event.preventDefault();
    });
    await render(
      <form onSubmit={submit}>
        <input aria-label="Name" />
        <Button busy={true} type="submit">
          {NAME}
        </Button>
      </form>,
    );
    const button = page.getByRole(...named("button", NAME));
    await button.click({ force: true });
    await page.getByRole("textbox").click();
    await userEvent.keyboard("{Enter}");

    expect(submit).not.toHaveBeenCalled();
  });

  test("a busy button doesn't open its dialog", async () => {
    const changeOpen = vi.fn<(isOpen: boolean) => void>();
    await render(
      <FormDialog
        closeLabel="Close"
        onOpenChange={changeOpen}
        title="Sign out"
        trigger={<Button busy={true}>{NAME}</Button>}
      >
        {null}
      </FormDialog>,
    );
    const button = page.getByRole(...named("button", NAME));
    await button.click({ force: true });
    await userEvent.keyboard("{Enter}");

    await expect.element(button).toHaveFocus();
    expect(changeOpen).not.toHaveBeenCalled();
  });
});

describe("a button that can't be used", () => {
  afterEach(async () => {
    await reduceMotion("no-preference");
  });

  test.for([
    {
      name: "a disabled Back button",
      button: (
        <Button disabled={true} variant="back">
          {NAME}
        </Button>
      ),
    },
    {
      name: "a secondary button with aria-disabled",
      button: (
        <Button aria-disabled={true} variant="secondary">
          {NAME}
        </Button>
      ),
    },
  ])("$name keeps its look when hovered", async ({ button }) => {
    await reduceMotion();
    await render(button);
    const control = page.getByRole(...named("button", NAME));
    function look(): readonly string[] {
      const { borderColor, boxShadow, color, textDecorationLine } =
        getComputedStyle(control.element());
      return [borderColor, boxShadow, color, textDecorationLine];
    }
    const before = look();
    await control.hover({ force: true });

    expect(control.element().matches(":hover")).toBe(true);
    expect(look()).toStrictEqual(before);
  });
});
