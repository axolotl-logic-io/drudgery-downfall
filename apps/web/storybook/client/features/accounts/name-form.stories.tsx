import { NameForm } from "@/client/features/accounts/name-form.tsx";
import preview from "../../../../.storybook/preview.tsx";

const meta = preview.meta({
  title: "Features/Accounts/Name Form",
  component: NameForm,
  tags: ["autodocs"],
});

export const NamedAccount = meta.story({
  args: {
    name: "Maren Ashford",
  },
});

export const UnnamedAccount = meta.story({
  args: {
    name: undefined,
  },
});
