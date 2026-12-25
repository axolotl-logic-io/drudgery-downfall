import { z } from "zod";
import { createBrowserPreferences } from "@/hooks/shared/browser-preferences.ts";
import { useBrowserPreference } from "@/hooks/shared/use-browser-preference.ts";

const GRIMOIRE_PANEL_TAB = z.enum(["essay", "notes", "timer"]);
type GrimoirePanelTab = z.infer<typeof GRIMOIRE_PANEL_TAB>;
const STORAGE_KEY = "grimoire-panel-tab";

const preferences = createBrowserPreferences(
  (stored) => GRIMOIRE_PANEL_TAB.safeParse(stored).data,
);

// Save the selected grimoire panel tab in this browser.
function selectGrimoirePanelTab(value: unknown): void {
  const tab = GRIMOIRE_PANEL_TAB.safeParse(value).data;
  if (tab === undefined) {
    return;
  }
  preferences.write(STORAGE_KEY, tab);
}

function useGrimoirePanelTab(): GrimoirePanelTab {
  return useBrowserPreference(preferences, STORAGE_KEY) ?? "essay";
}

export type { GrimoirePanelTab };
export { GRIMOIRE_PANEL_TAB, selectGrimoirePanelTab, useGrimoirePanelTab };
