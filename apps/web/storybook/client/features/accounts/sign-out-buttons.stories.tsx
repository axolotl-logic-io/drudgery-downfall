import { SignOutButtons } from "@/client/features/accounts/sign-out-buttons.tsx";
import preview from "../../../../.storybook/preview.tsx";

const meta = preview.meta({
  title: "Features/Accounts/Sign Out Buttons",
  component: SignOutButtons,
  tags: ["autodocs"],
});

export const Default = meta.story({});
