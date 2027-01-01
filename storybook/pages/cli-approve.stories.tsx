import preview from "#.storybook/preview.tsx";
import { sitePage } from "#storybook/shared/site-page.tsx";
import { CLI_PERMISSIONS, READ_OWN_ANALYTICS, READ_OWN_FEEDBACK } from "@/shared/constants/cli.ts";
import { CliApprovePage } from "@/web/features/accounts/cli-approve-page.tsx";

const meta = preview.meta({
  component: CliApprovePage,
  decorators: [sitePage()],
  parameters: { layout: "fullscreen" },
  args: {
    email: "marlow@example.com",
    approval: {
      permissions: [READ_OWN_ANALYTICS, READ_OWN_FEEDBACK],
      signedQuery: "signed-query",
    },
  },
});

export const Waiting = meta.story({});

export const WaitingAdmin = meta.story({
  args: { approval: { permissions: CLI_PERMISSIONS, signedQuery: "signed-query" } },
});

export const NothingWaiting = meta.story({ args: { approval: undefined } });
