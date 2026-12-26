"use client";

import type { JSX } from "react";
import { Stack } from "@/client/base/stack.tsx";
import { SignOutButtons } from "@/client/features/accounts/sign-out-buttons.tsx";
import { PageError } from "@/client/features/site/page-error.tsx";

export default function SettingsError({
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
