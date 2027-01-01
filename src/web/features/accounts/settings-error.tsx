"use client";

import type { JSX } from "react";
import { Stack } from "@/web/base/stack.tsx";
import { SignOutButtons } from "@/web/features/accounts/sign-out-buttons.tsx";
import { PageError } from "@/web/features/site/page-error.tsx";

function SettingsError({
  error,
  retry,
}: {
  readonly error: Error & { digest?: string };
  readonly retry: () => void;
}): JSX.Element {
  return (
    <Stack gap={4}>
      <PageError flush={true} error={error} onRetry={retry} />
      <SignOutButtons />
    </Stack>
  );
}

export { SettingsError };
