// Content stays still: a notice takes the room of the content it replaces, and what
// follows the held room stays put as the notice comes and goes.

import { describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-react";
import {
  boxOf,
  boxOfNow,
} from "#tests/runners/vitest/browser/shared/stable/browser.ts";
import { HeldRoomPart } from "./held-room-test-kit.tsx";

const SAVED = "Saved.";
const AFTER_ROOM = "After the held room";

function afterTop(): number {
  return boxOfNow(page.getByText(AFTER_ROOM, { exact: true })).top;
}

describe("the held room", () => {
  test("a notice taking the place of a form that closes moves nothing after it", async () => {
    const screen = await render(
      <HeldRoomPart after={AFTER_ROOM} form={true} status={undefined} />,
    );
    const { top } = await boxOf(page.getByText(AFTER_ROOM, { exact: true }));

    await screen.rerender(
      <HeldRoomPart after={AFTER_ROOM} form={false} status={SAVED} />,
    );

    await expect.element(page.getByRole("status")).toHaveTextContent(SAVED);
    expect(afterTop()).toBe(top);
  });
});
