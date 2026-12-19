import type { ComponentProps, JSX } from "react";
import { GrimoirePage } from "./grimoire-hydration.fixture.tsx";

const GRIMOIRE_PANEL_LABELS = {
  label: "Grimoire panel",
  expand: "Open grimoire panel",
  collapse: "Close grimoire panel",
};
function grimoirePageFixture(
  options: Pick<ComponentProps<typeof GrimoirePage>, "headerArrives"> = {},
): JSX.Element {
  return <GrimoirePage {...options} labels={GRIMOIRE_PANEL_LABELS} />;
}

export { GRIMOIRE_PANEL_LABELS, grimoirePageFixture };
