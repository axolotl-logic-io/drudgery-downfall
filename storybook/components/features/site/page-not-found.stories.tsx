import preview from "#.storybook/preview.tsx";
import { PageNotFound } from "@/components/features/site/page-not-found.tsx";
import { PROBLEMS_COPY } from "@/copy/shared/problems.ts";
import { userMessage } from "@/util/shared/app-error.ts";

const meta = preview.meta({
  component: PageNotFound,
  args: { message: PROBLEMS_COPY.pageNotFound },
});

export const Default = meta.story({});

export const MissingGrimoire = meta.story({
  args: { message: userMessage("not-found") },
});
