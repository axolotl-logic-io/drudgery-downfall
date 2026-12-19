import type { JSX } from "react";
import { PanelLink } from "@/client/features/site/site-panel.tsx";
import preview from "../../../.storybook/preview.tsx";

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
  title: "Features/Site/Panel Link",
  component: PanelLink,
  tags: ["autodocs"],
  args: {
    href: "/credits",
    children: "Credits",
  },
});

export const Single = meta.story({});

export const List = meta.story({
  render: (): JSX.Element => (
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
  ),
});
