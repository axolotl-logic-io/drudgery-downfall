import { BackLink } from "@/shared/presentation/ui/back-link.tsx";
import preview from "../../../../.storybook/preview.tsx";

const meta = preview.meta({
  component: BackLink,
  tags: ["autodocs"],
  args: { href: "/grimoires", children: "Grimoires" },
});

export const Default = meta.story({});

export const LongName = meta.story({
  args: {
    children:
      "Herbariums and local knowledge across three centuries of field notes",
  },
});
