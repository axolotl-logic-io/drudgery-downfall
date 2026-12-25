import type { JSX } from "react";
import { PageNotFound } from "@/components/features/site/page-not-found.tsx";
import { PROBLEMS_COPY } from "@/copy/shared/problems.ts";

export default function NotFound(): JSX.Element {
  return <PageNotFound message={PROBLEMS_COPY.pageNotFound} />;
}
