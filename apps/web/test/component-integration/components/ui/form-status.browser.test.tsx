import { describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-react";
import { Button } from "@/client/shared/ui/button.tsx";
import { FormStatus } from "@/shared/presentation/ui/form-message.tsx";
import { boxOf } from "../../../support/stable/browser.ts";
import { named } from "../../../support/stable/named.ts";
import { requireTestCondition } from "../../../support/test-condition.ts";

const SAVING = "Saving your spell";
const UNDO = "Undo";
// A visually hidden box is at most this many pixels across.
const HIDDEN_WIDTH = 1;

// The box the status draws around its live region.
async function statusBox(): Promise<DOMRect> {
  const live = page.getByRole("status").element();
  requireTestCondition(
    live.parentElement !== null,
    "The live region sits inside the status box",
  );
  return await boxOf(live.parentElement);
}

describe("a form status", () => {
  test("an empty status is hidden, then shows and announces a message added later", {
    tags: ["feedback-recovery"],
  }, async () => {
    const screen = await render(<FormStatus>{""}</FormStatus>);
    const live = page.getByRole("status").element();

    expect((await statusBox()).width).toBeLessThanOrEqual(HIDDEN_WIDTH);

    await screen.rerender(<FormStatus>{SAVING}</FormStatus>);

    expect(page.getByRole("status").element()).toBe(live);
    await expect.element(page.getByRole("status")).toHaveTextContent(SAVING);
    expect((await statusBox()).width).toBeGreaterThan(HIDDEN_WIDTH);
  });

  test("a status with actions stays shown while its message is empty", {
    tags: ["discoverability"],
  }, async () => {
    await render(
      <FormStatus actions={<Button variant="secondary">{UNDO}</Button>} />,
    );

    expect((await statusBox()).width).toBeGreaterThan(HIDDEN_WIDTH);
    await expect
      .element(page.getByRole(...named("button", UNDO)))
      .toBeVisible();
  });
});
