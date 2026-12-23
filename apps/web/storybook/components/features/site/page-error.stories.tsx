import { fn } from "storybook/test";
import { PageError } from "@/components/features/site/page-error.tsx";
import { AppError } from "@/util/shared/app-error.ts";
import preview from "../../../../.storybook/preview.tsx";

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

export const DatabaseUnreachable = meta.story({
  args: {
    error: new AppError("database-unreachable", {
      cause: "connection refused",
    }),
  },
});

export const DatabaseQueryFailed = meta.story({
  args: {
    error: new AppError("database-query-failed", { cause: "syntax error" }),
  },
});

export const NotFound = meta.story({
  args: {
    error: new AppError("not-found", { cause: "missing grimoire" }),
  },
});
