import preview from "#.storybook/preview.tsx";
import { topSitePage } from "#storybook/shared/site-page.tsx";
import { CLI_PERMISSIONS } from "@/shared/constants/cli.ts";
import { CliApprovePage } from "@/web/features/accounts/cli-approve-page.tsx";

const meta = preview.meta({
  component: CliApprovePage,
  decorators: [topSitePage()],
  parameters: { layout: "fullscreen" },
  args: {
    email: "marlow@example.com",
    approval: { permissions: CLI_PERMISSIONS, signedQuery: "signed-query" },
  },
});

export const Waiting = meta.story({});

export const NothingWaiting = meta.story({ args: { approval: undefined } });
