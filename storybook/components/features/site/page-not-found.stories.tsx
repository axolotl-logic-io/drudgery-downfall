import preview from "#.storybook/preview.tsx";
import { PageNotFound } from "@/components/features/site/page-not-found.tsx";
import { PROBLEMS_COPY } from "@/copy/shared/problems.ts";

const meta = preview.meta({
  component: PageNotFound,
  args: { message: PROBLEMS_COPY.pageNotFound },
});

export const Default = meta.story({});
