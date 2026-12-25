import preview from "#.storybook/preview.tsx";
import { Button } from "@/components/base/button.tsx";
import { ProblemPanel } from "@/components/base/problem-panel.tsx";
import { PROBLEMS_COPY } from "@/copy/shared/problems.ts";

const meta = preview.meta({
  component: ProblemPanel,
  args: {
    heading: PROBLEMS_COPY.notFoundHeading,
    message: PROBLEMS_COPY.pageNotFound,
  },
});

export const MessageOnly = meta.story({});

export const WithAction = meta.story({
  args: {
    heading: PROBLEMS_COPY.errorHeading,
    message: PROBLEMS_COPY.unknownError,
    children: <Button>{PROBLEMS_COPY.retry}</Button>,
  },
});
