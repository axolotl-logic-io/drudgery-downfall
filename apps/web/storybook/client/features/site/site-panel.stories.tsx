import type { JSX } from "react";
import { PanelLink, SitePanel } from "@/client/features/site/site-panel.tsx";
import preview from "../../../../.storybook/preview.tsx";

interface LinkItem {
  readonly href: string;
  readonly label: string;
}

const LINKS: readonly LinkItem[] = [
  { href: "/grimoires", label: "Library" },
  { href: "/timer", label: "Timer" },
  { href: "/credits", label: "Credits" },
];

// A link in the site panel. Following it closes the panel.
const meta = preview.meta({
  title: "Features/Site/Site Panel",
  component: PanelLink,
  tags: ["autodocs"],
  args: {
    href: "/credits",
    children: "Credits",
  },
});

const LINK_LIST: JSX.Element = (
  <nav aria-label="Site links" className="flex w-64 flex-col">
    <ul className="flex flex-col">
      {LINKS.map(
        (link: LinkItem): JSX.Element => (
          <li key={link.href}>
            <PanelLink href={link.href}>{link.label}</PanelLink>
          </li>
        ),
      )}
    </ul>
  </nav>
);

export const Single = meta.story({});

export const List = meta.story({
  render: (): JSX.Element => LINK_LIST,
});

// The site panel, closed, with a list of links in it.
export const Panel = meta.story({
  parameters: {
    layout: "fullscreen",
  },
  render: (): JSX.Element => <SitePanel links={LINK_LIST} />,
});
