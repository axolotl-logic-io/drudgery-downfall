import type { StoryContext } from "@storybook/nextjs-vite";
import { expect, mocked } from "storybook/test";
import { setTimeZoneAction } from "@/actions/features/accounts/settings.ts";
import { TimeZoneForm } from "@/components/features/accounts/time-zone-form.tsx";
import { ACCOUNT_COPY } from "@/copy/features/accounts/account.ts";
import { PASSAGES_COPY } from "@/copy/features/passages/passages.ts";
import preview from "../../../../.storybook/preview.tsx";

const TIME_ZONES: readonly string[] = [
  "America/New_York",
  "America/Chicago",
  "America/Denver",
  "America/Los_Angeles",
  "Europe/London",
  "Asia/Tokyo",
  "UTC",
];

const meta = preview.meta({
  component: TimeZoneForm,
  tags: ["autodocs"],
  args: {
    saved: "America/New_York",
    choices: TIME_ZONES,
  },
});

export const Default = meta.story({});

export const UtcDefault = meta.story({
  args: {
    saved: "UTC",
  },
});

export const Failed = meta.story({
  beforeEach: (): void => {
    mocked(setTimeZoneAction).mockRejectedValueOnce(new Error("No answer"));
  },
  play: async ({
    canvas,
    userEvent,
  }: Pick<StoryContext, "canvas" | "userEvent">): Promise<void> => {
    await userEvent.click(
      canvas.getByRole("button", { name: ACCOUNT_COPY.saveTimeZone }),
    );
    await expect(await canvas.findByRole("alert")).toHaveTextContent(
      PASSAGES_COPY.saveFailed,
    );
  },
});
