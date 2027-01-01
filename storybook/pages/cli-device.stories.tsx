import preview from "#.storybook/preview.tsx";
import { topSitePage } from "#storybook/shared/site-page.tsx";
import { CLI_PERMISSIONS } from "@/shared/constants/cli.ts";
import { CliDevicePage } from "@/web/features/accounts/cli-device-page.tsx";

const meta = preview.meta({
  component: CliDevicePage,
  decorators: [topSitePage()],
  parameters: { layout: "fullscreen" },
  args: { email: "marlow@example.com", permissions: CLI_PERMISSIONS },
});

export const Default = meta.story({});
