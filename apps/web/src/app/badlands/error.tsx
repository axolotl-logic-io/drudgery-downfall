"use client";

import type { JSX } from "react";
import { PageError } from "@/client/features/site/page-error.tsx";
import { WorkspaceContent } from "@/shared/presentation/ui/page-workspace.tsx";

export default function BadlandsError({
  error,
  retry,
}: {
  readonly error: Error & { digest?: string };
  readonly retry: () => void;
}): JSX.Element {
  return (
    <WorkspaceContent>
      <PageError flush={true} error={error} retry={retry} />
    </WorkspaceContent>
  );
}
