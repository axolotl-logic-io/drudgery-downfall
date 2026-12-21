import { Button } from "@/client/shared/ui/button.tsx";
import { PROBLEMS_COPY } from "@/shared/presentation/copy/problems.ts";
import { ProblemPanel } from "@/shared/presentation/ui/problem-panel.tsx";
import preview from "../../../../.storybook/preview.tsx";

// What a page shows when it fails or isn't found: a heading, a message and
// any actions.
const meta = preview.meta({
  component: ProblemPanel,
  tags: ["autodocs"],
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
