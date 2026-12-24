import { describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-react";
import { FormStatus } from "@/components/base/form-message.tsx";
import { requireTestCondition } from "../../../../shared/condition-test-kit.ts";
import { boxOf } from "../shared/stable/browser.ts";

const SAVING = "Saving your task";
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
  test("an empty status is hidden, then shows and announces a message added later", async () => {
    const screen = await render(<FormStatus>{""}</FormStatus>);
    const live = page.getByRole("status").element();

    expect((await statusBox()).width).toBeLessThanOrEqual(HIDDEN_WIDTH);

    await screen.rerender(<FormStatus>{SAVING}</FormStatus>);

    expect(page.getByRole("status").element()).toBe(live);
    await expect.element(page.getByRole("status")).toHaveTextContent(SAVING);
    expect((await statusBox()).width).toBeGreaterThan(HIDDEN_WIDTH);
  });
});
