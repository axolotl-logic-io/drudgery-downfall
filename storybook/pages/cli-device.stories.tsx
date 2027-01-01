import preview from "#.storybook/preview.tsx";
import { sitePage } from "#storybook/shared/site-page.tsx";
import { CLI_PERMISSIONS, READ_OWN_ANALYTICS, READ_OWN_FEEDBACK } from "@/shared/constants/cli.ts";
import { CliDevicePage } from "@/web/features/accounts/cli-device-page.tsx";

const meta = preview.meta({
  component: CliDevicePage,
  decorators: [sitePage()],
  parameters: { layout: "fullscreen" },
  args: { email: "marlow@example.com", permissions: [READ_OWN_ANALYTICS, READ_OWN_FEEDBACK] },
});

export const Default = meta.story({});

export const Admin = meta.story({ args: { permissions: CLI_PERMISSIONS } });
