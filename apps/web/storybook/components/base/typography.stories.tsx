import { Heading, TextLink } from "@/components/base/typography.tsx";
import preview from "../../../.storybook/preview.tsx";

// Text links and headings, the shared type styles for page text.
const meta = preview.meta({
  component: TextLink,
  tags: ["autodocs"],
  args: { href: "/grimoires", children: "Open Grimoires" },
});

export const NextLink = meta.story({});

export const Anchor = meta.story({
  render: () => (
    <TextLink as="a" href="https://www.zotero.org/">
      Zotero
    </TextLink>
  ),
});

export const HeadingSection = meta.story({
  render: () => <Heading>Tasks</Heading>,
});

export const HeadingPage = meta.story({
  render: () => (
    <Heading as="h1" size="page">
      Grimoires
    </Heading>
  ),
});

export const HeadingSite = meta.story({
  render: () => (
    <Heading as="h1" size="site">
      Project Buddy
    </Heading>
  ),
});

export const HeadingPart = meta.story({
  render: () => <Heading size="part">Word goal</Heading>,
});

export const HeadingGroup = meta.story({
  render: () => (
    <Heading as="h3" size="group">
      Daily tasks
    </Heading>
  ),
});
