import { z } from "zod";
import { useBrowserPreference } from "@/hooks/shared/use-browser-preference.ts";
import { createBrowserPreferences } from "@/shared/browser/browser-preferences.ts";

const GRIMOIRE_PANEL_TAB = z.enum(["essay", "notes", "timer"]);
type GrimoirePanelTab = z.infer<typeof GRIMOIRE_PANEL_TAB>;
const STORAGE_KEY = "grimoire-panel-tab";

const preferences = createBrowserPreferences(
  (stored) => GRIMOIRE_PANEL_TAB.safeParse(stored).data,
  "latest",
);

// Save the selected grimoire panel tab in this browser.
function selectGrimoirePanelTab(value: string): void {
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
export { selectGrimoirePanelTab, useGrimoirePanelTab };
