import { describe, expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-react";
import { Button } from "@/components/base/button.tsx";
import { tabForward } from "../../../support/stable/browser.ts";
import { named } from "../../../support/stable/named.ts";

const NAME = "Save changes";

describe("a busy button", () => {
  test("a busy button is disabled, so a second press can't repeat its work", async () => {
    const press = vi.fn<() => void>();
    await render(
      <Button busy={true} onClick={press}>
        {NAME}
      </Button>,
    );
    const button = page.getByRole(...named("button", NAME));

    await expect.element(button).toBeDisabled();
    await button.click({ force: true });

    expect(press).not.toHaveBeenCalled();
  });

  test("a busy button that sets aria-disabled keeps its focus", {
    tags: ["keyboard-focus"],
  }, async () => {
    const screen = await render(<Button aria-disabled={false}>{NAME}</Button>);
    await tabForward();
    await screen.rerender(
      <Button aria-disabled={true} busy={true}>
        {NAME}
      </Button>,
    );
    const button = page.getByRole(...named("button", NAME));

    await expect.element(button).toHaveAttribute("aria-busy", "true");
    await expect.element(button).toHaveFocus();
  });
});
