import type { StoryContext } from "@storybook/nextjs-vite";
import { expect, spyOn, within } from "storybook/test";
import { CopyTimerUrl } from "@/client/features/timer/copy-timer-url.tsx";
import { USER_ID } from "@/shared/domain/ids.ts";
import { TIMER_COPY } from "@/shared/presentation/copy/timer.ts";
import { sharedTimerPath } from "@/shared/presentation/timer/shared-timer.ts";
import preview from "../../../../.storybook/preview.tsx";

const ACCOUNT_ID = USER_ID.parse("00000000-0000-4000-8000-000000000831");

// Copy Timer URL in the Timer panel's Share group: it copies the link to
// the account's own timer page.
const meta = preview.meta({
  component: CopyTimerUrl,
  parameters: { layout: "centered" },
  args: { account: ACCOUNT_ID },
});

export const Default = meta.story({});

export const Copied = meta.story({
  beforeEach: (): (() => void) => {
    const write = spyOn(navigator.clipboard, "writeText").mockResolvedValue(
      undefined,
    );
    return (): void => {
      write.mockRestore();
    };
  },
  play: async ({
    canvas,
    userEvent,
  }: Pick<StoryContext, "canvas" | "userEvent">): Promise<void> => {
    await userEvent.click(
      canvas.getByRole("button", { name: TIMER_COPY.copyTimerUrl }),
    );
    await expect(
      await within(document.body).findByText(TIMER_COPY.copied),
    ).toBeVisible();
  },
});

export const ClipboardRefused = meta.story({
  beforeEach: (): (() => void) => {
    const write = spyOn(navigator.clipboard, "writeText").mockRejectedValue(
      new DOMException("Denied", "NotAllowedError"),
    );
    return (): void => {
      write.mockRestore();
    };
  },
  play: async ({
    canvas,
    userEvent,
  }: Pick<StoryContext, "canvas" | "userEvent">): Promise<void> => {
    await userEvent.click(
      canvas.getByRole("button", { name: TIMER_COPY.copyTimerUrl }),
    );
    const url = new URL(sharedTimerPath(ACCOUNT_ID), globalThis.location.origin)
      .href;
    await expect(
      await within(document.body).findByText(
        TIMER_COPY.copyTimerUrlFailed(url),
      ),
    ).toBeVisible();
  },
});
