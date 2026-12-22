import { NameForm } from "@/components/features/accounts/name-form.tsx";
import preview from "../../../../.storybook/preview.tsx";

const meta = preview.meta({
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
