import type { JSX } from "react";
import { PageNotFound } from "@/server/views/site/page-not-found.tsx";
import { PROBLEMS_COPY } from "@/shared/presentation/copy/problems.ts";

// An unmatched address and any route without a closer not-found page use
// this view. A missing quest renders its own notice.
export default function NotFound(): JSX.Element {
  return <PageNotFound message={PROBLEMS_COPY.pageNotFound} />;
}
