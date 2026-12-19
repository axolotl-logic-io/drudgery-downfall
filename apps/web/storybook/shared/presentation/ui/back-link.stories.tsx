import { BackLink } from "@/shared/presentation/ui/back-link.tsx";
import preview from "../../../../.storybook/preview.tsx";

const meta = preview.meta({
  title: "Shared UI/Back Link",
  component: BackLink,
  tags: ["autodocs"],
  args: { href: "/library", children: "Library" },
});

export const Default = meta.story({});

export const LongName = meta.story({
  args: {
    children:
      "Herbariums and local knowledge across three centuries of field notes",
  },
});
