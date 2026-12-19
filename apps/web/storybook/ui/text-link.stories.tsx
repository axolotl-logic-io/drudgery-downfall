import { TextLink } from "@/shared/presentation/ui/typography.tsx";
import preview from "../../.storybook/preview.tsx";

const meta = preview.meta({
  title: "Shared UI/Text Link",
  component: TextLink,
  tags: ["autodocs"],
  args: { href: "/library", children: "Open the library" },
});

export const NextLink = meta.story({});

export const Anchor = meta.story({
  render: () => (
    <TextLink as="a" href="https://www.zotero.org/">
      Zotero
    </TextLink>
  ),
});
