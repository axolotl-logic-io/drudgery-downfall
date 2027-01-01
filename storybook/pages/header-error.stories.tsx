import { fn } from "storybook/test";
import preview from "#.storybook/preview.tsx";
import { headerAbove } from "#storybook/shared/site-page.tsx";
import HeaderError from "@/app/@header/error.tsx";
import { CreditsPage } from "@/web/features/site/credits-page.tsx";

const meta = preview.meta({
  component: HeaderError,
  decorators: [headerAbove(<CreditsPage />)],
  parameters: { layout: "fullscreen" },
  args: { error: new Error("Unexpected failure"), retry: fn() },
});

export const Default = meta.story({});
