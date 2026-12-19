import preview from "../../../../.storybook/preview.tsx";
import { SignOutButtons } from "./sign-out-buttons.tsx";

const meta = preview.meta({
  title: "Features/Accounts/Sign Out Buttons",
  component: SignOutButtons,
  tags: ["autodocs"],
});

export const Default = meta.story({});
