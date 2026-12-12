import type { JSX } from "react";
import { PageNotFound } from "@/components/ui/page-not-found.tsx";
import { PROBLEMS_COPY } from "@/ui/copy/problems.ts";

// An unmatched address and any route without a closer not-found page use
// this view. A missing quest renders its own notice.
export default function NotFound(): JSX.Element {
  return <PageNotFound message={PROBLEMS_COPY.pageNotFound} />;
}
