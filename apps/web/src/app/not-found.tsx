import type { JSX } from "react";
import { PageNotFound } from "@/components/features/site/page-not-found.tsx";
import { PROBLEMS_COPY } from "@/copy/shared/problems.ts";

// An unmatched address and any route without a closer not-found page use
// this view. A missing grimoire renders its own notice.
export default function NotFound(): JSX.Element {
  return <PageNotFound message={PROBLEMS_COPY.pageNotFound} />;
}
