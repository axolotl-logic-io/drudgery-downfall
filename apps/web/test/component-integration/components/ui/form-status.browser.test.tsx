import type { JSX } from "react";
import { describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-react";
import { Button } from "@/client/shared/ui/button.tsx";
import { FormStatus } from "@/shared/presentation/ui/form-message.tsx";
import { named } from "../../../support/stable/named.ts";
import { requireTestCondition } from "../../../support/test-condition.ts";

const SAVING = "Saving your spell";
const UNDO = "Undo";
// A visually hidden box is at most this many pixels across.
const HIDDEN_WIDTH = 1;

// The status with a message, which is empty when the message is "".
function Status({ message }: { readonly message: string }): JSX.Element {
  return <FormStatus>{message}</FormStatus>;
}

// The box the status draws around its live region.
function statusBox(): DOMRect {
  const live = page.getByRole("status").element();
  requireTestCondition(
    live.parentElement !== null,
    "The live region sits inside the status box",
  );
  return live.parentElement.getBoundingClientRect();
}

describe("a form status", {
  tags: ["feedback-recovery"],
}, () => {
  test("an empty status is hidden, then shows and announces a message added later", async () => {
    const screen = await render(<Status message="" />);
    const live = page.getByRole("status").element();

    expect(statusBox().width).toBeLessThanOrEqual(HIDDEN_WIDTH);

    await screen.rerender(<Status message={SAVING} />);

    expect(page.getByRole("status").element()).toBe(live);
    expect(live.textContent).toBe(SAVING);
    expect(statusBox().width).toBeGreaterThan(HIDDEN_WIDTH);
  });

  test("a status with actions stays shown while its message is empty", async () => {
    await render(
      <FormStatus actions={<Button variant="secondary">{UNDO}</Button>} />,
    );

    expect(statusBox().width).toBeGreaterThan(HIDDEN_WIDTH);
    await expect
      .element(page.getByRole(...named("button", UNDO)))
      .toBeVisible();
  });
});
