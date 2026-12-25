import { fn } from "storybook/test";
import preview from "#.storybook/preview.tsx";
import { PageError } from "@/components/features/site/page-error.tsx";

const meta = preview.meta({
  component: PageError,
  parameters: {
    layout: "padded",
  },
  args: {
    onRetry: fn(),
  },
});

export const UnknownError = meta.story({
  args: {
    error: new Error("Unexpected failure"),
  },
});
