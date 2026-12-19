import type { JSX } from "react";
import { GrimoireSidePanel } from "@/client/features/grimoires/grimoire-side-panel.tsx";
import {
  HeaderPanel,
  HeaderPanelControl,
} from "@/client/features/site/header-panel-control.tsx";
import preview from "../../../../.storybook/preview.tsx";

const PANEL_LABELS: {
  readonly label: string;
  readonly expand: string;
  readonly collapse: string;
} = {
  label: "Grimoire panel",
  expand: "Open grimoire panel",
  collapse: "Close grimoire panel",
};

const PANEL: JSX.Element = (
  <div className="flex flex-col gap-2 text-sm">
    <p className="font-heading font-semibold">Field Notes</p>
    <p className="text-muted">
      Cross-check parish register folio 14r before revising section 2.
    </p>
  </div>
);

const HEADER_ROW_CLASS =
  "relative flex min-h-14 items-center border-b border-line px-4 font-heading font-semibold";

// The site header's panel host. HeaderPanel gives a portal target to the
// header's HeaderPanelControl, and a GrimoireSidePanel portals its trigger
// into that target.
const meta = preview.meta({
  title: "Features/Site/Header Panel",
  component: HeaderPanel,
  tags: ["autodocs"],
  parameters: {
    layout: "fullscreen",
  },
  args: {
    children: null,
  },
});

export const WithSidePanel = meta.story({
  render: (): JSX.Element => (
    <HeaderPanel>
      <div className={HEADER_ROW_CLASS}>
        <span>Grimoire</span>
        <HeaderPanelControl className="pointer-events-none absolute inset-y-0 end-0 empty:hidden has-[:is(button[data-side=right])]:w-panel-tab-width" />
      </div>
      <GrimoireSidePanel labels={PANEL_LABELS} panel={PANEL}>
        <div className="rounded-box border border-line bg-field p-6">
          <p className="text-muted text-sm">
            The grimoire workspace sits below the header.
          </p>
        </div>
      </GrimoireSidePanel>
    </HeaderPanel>
  ),
});
