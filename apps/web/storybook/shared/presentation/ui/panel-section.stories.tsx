import {
  PanelLabel,
  PanelRows,
  PanelRule,
} from "@/shared/presentation/ui/panel-section.tsx";
import preview from "../../../../.storybook/preview.tsx";

const meta = preview.meta({
  title: "Shared UI/Panel Section",
  component: PanelRows,
  tags: ["autodocs"],
});

export const Sections = meta.story({
  render: () => (
    <div className="max-w-xs">
      <PanelLabel>Places</PanelLabel>
      <PanelRows>
        <a className="block min-h-target px-3 py-2" href="/library">
          Library
        </a>
        <a className="block min-h-target px-3 py-2" href="/badlands">
          Badlands
        </a>
      </PanelRows>
      <PanelRule />
      <fieldset>
        <PanelLabel as="legend">Account</PanelLabel>
        <PanelRows>
          <a className="block min-h-target px-3 py-2" href="/settings">
            Settings
          </a>
        </PanelRows>
      </fieldset>
    </div>
  ),
});
