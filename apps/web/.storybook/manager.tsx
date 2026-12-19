/** @jsxRuntime automatic */
// Storybook bundles manager code with the classic JSX transform, which needs
// a React global the manager does not have; this pragma tells its bundler
// (esbuild) to use the automatic runtime instead.

import type { ReactNode } from "react";
import { AddonPanel } from "storybook/internal/components";
import type { Addon_RenderOptions } from "storybook/internal/types";
import { addons, types } from "storybook/manager-api";
import { ADDON_ID, PANEL_ID } from "./component-tree/render-tree-events.ts";
import { RenderTreePanel } from "./component-tree/render-tree-panel.tsx";

const PANEL_TITLE = "Render tree";

addons.register(ADDON_ID, () => {
  addons.add(PANEL_ID, {
    type: types.PANEL,
    title: PANEL_TITLE,
    render: ({ active }: Partial<Addon_RenderOptions>): ReactNode => (
      <AddonPanel active={active === true}>
        <RenderTreePanel />
      </AddonPanel>
    ),
  });
});
