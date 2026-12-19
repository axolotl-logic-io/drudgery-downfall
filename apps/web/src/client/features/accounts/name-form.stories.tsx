import preview from "../../../../.storybook/preview.tsx";
import { NameForm } from "./name-form.tsx";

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
