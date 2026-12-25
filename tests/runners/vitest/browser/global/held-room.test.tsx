// Content stays still: a notice takes the room of the content it replaces, and what
// follows the held room stays put as the notice comes and goes.

import type { JSX } from "react";
import { describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-react";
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

// A part of a page with a form that saving closes, its notice, and what
// comes after them.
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
