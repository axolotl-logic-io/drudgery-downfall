"use client";

import type { JSX } from "react";
import { PageError } from "@/client/features/site/page-error.tsx";

export default function ErrorBoundary({
  error,
  retry,
}: {
  readonly error: Error & { digest?: string };
  readonly retry: () => void;
}): JSX.Element {
  return <PageError error={error} onRetry={retry} />;
}
