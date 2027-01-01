"use client";

import type { JSX } from "react";
import { SettingsError } from "@/web/features/accounts/settings-error.tsx";

export default function ErrorBoundary({
  error,
  retry,
}: {
  readonly error: Error & { digest?: string };
  readonly retry: () => void;
}): JSX.Element {
  return <SettingsError error={error} retry={retry} />;
}
