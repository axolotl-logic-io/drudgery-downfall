import preview from "#.storybook/preview.tsx";
import { t } from "#tests/shared/site-text.ts";
import { Button } from "@/components/base/button.tsx";
import { ProblemPanel } from "@/components/base/problem-panel.tsx";

const meta = preview.meta({
  component: ProblemPanel,
  args: {
    heading: t("problems.notFoundHeading"),
    message: t("problems.pageNotFound"),
  },
});

export const MessageOnly = meta.story({});

export const WithAction = meta.story({
  args: {
    heading: t("problems.errorHeading"),
    message: t("problems.unknownError"),
    children: <Button>{t("problems.retry")}</Button>,
  },
});
