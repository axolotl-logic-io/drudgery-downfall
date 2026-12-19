import { Heading, TextLink } from "@/shared/presentation/ui/typography.tsx";
import preview from "../../../../.storybook/preview.tsx";

// Text links and headings, the shared type styles for page text.
const meta = preview.meta({
  title: "Shared UI/Typography",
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

export const HeadingSection = meta.story({
  render: () => <Heading>Tasks</Heading>,
});

export const HeadingPage = meta.story({
  render: () => (
    <Heading as="h1" size="page">
      Library
    </Heading>
  ),
});

export const HeadingFolio = meta.story({
  render: () => (
    <Heading as="h1" size="folio">
      Grimoire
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
