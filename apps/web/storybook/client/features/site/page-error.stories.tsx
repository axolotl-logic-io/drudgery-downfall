import { fn } from "storybook/test";
import { PageError } from "@/client/features/site/page-error.tsx";
import { AppError } from "@/shared/contracts/app-error.ts";
import preview from "../../../../.storybook/preview.tsx";

const meta = preview.meta({
  title: "Features/Site/Page Error",
  component: PageError,
  parameters: {
    layout: "padded",
  },
  args: {
    retry: fn(),
  },
});

export const UnknownError = meta.story({
  args: {
    error: new Error("Unexpected failure"),
  },
});

export const DatabaseUnreachable = meta.story({
  args: {
    error: new AppError("database-unreachable", "connection refused"),
  },
});

export const SignedOut = meta.story({
  args: {
    error: new AppError("signed-out", "expired session"),
  },
});

export const NotFound = meta.story({
  args: {
    error: new AppError("not-found", "missing grimoire"),
  },
});
