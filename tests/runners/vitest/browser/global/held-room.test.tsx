import type { JSX } from "react";
import { describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import { render } from "#tests/runners/vitest/browser/shared/render-with-text-test-kit.tsx";
import {
  boxOf,
  boxOfNow,
} from "#tests/runners/vitest/browser/shared/stable/browser.ts";
import { FormStatus } from "@/components/base/form-message.tsx";
import { HeldRoom } from "@/components/base/held-room.tsx";

const SAVED = "Saved.";
const AFTER_ROOM = "After the held room";
const FORM_LINES: readonly string[] = [
  "Amount",
  "How many to add",
  "Save",
  "Cancel",
];

function heldRoomPart(hasForm: boolean, status?: string): JSX.Element {
  let content: JSX.Element | undefined;
  if (hasForm) {
    content = (
      <div>
        {FORM_LINES.map((line) => (
          <p key={line}>{line}</p>
        ))}
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-3">
      <HeldRoom>
        {content}
        <FormStatus>{status}</FormStatus>
      </HeldRoom>
      <p>{AFTER_ROOM}</p>
    </div>
  );
}

function afterTop(): number {
  return boxOfNow(page.getByText(AFTER_ROOM)).top;
}

describe("the held room", () => {
  test("a notice taking the place of a form that closes moves nothing after it", async () => {
    const screen = await render(heldRoomPart(true));
    const { top } = await boxOf(page.getByText(AFTER_ROOM));

    await screen.rerender(heldRoomPart(false, SAVED));

    await expect.element(page.getByRole("status")).toHaveTextContent(SAVED);
    expect(afterTop()).toBe(top);
  });
});
