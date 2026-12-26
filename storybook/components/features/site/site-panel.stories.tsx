import type { ComponentProps, JSX } from "react";
import preview from "#.storybook/preview.tsx";
import { GRIMOIRES_PLACE, TIMER_PLACE } from "@/client/features/site/places.ts";
import { PanelLink, SitePanel } from "@/client/features/site/site-panel.tsx";

interface LinkItem {
  readonly href: string;
  readonly icon?: ComponentProps<typeof PanelLink>["icon"];
  readonly label: string;
}

const LINKS: readonly LinkItem[] = [
  { href: "/grimoires", icon: GRIMOIRES_PLACE.icon, label: "Grimoires" },
  { href: "/timer", icon: TIMER_PLACE.icon, label: "Timer" },
  { href: "/credits", label: "Credits" },
];

const meta = preview.meta({
  component: PanelLink,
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
            <PanelLink href={link.href} icon={link.icon}>
              {link.label}
            </PanelLink>
          </li>
        ),
      )}
    </ul>
  </nav>
);

export const List = meta.story({
  render: (): JSX.Element => LINK_LIST,
});

export const Panel = meta.story({
  parameters: {
    layout: "fullscreen",
  },
  render: (): JSX.Element => <SitePanel links={LINK_LIST} />,
});
