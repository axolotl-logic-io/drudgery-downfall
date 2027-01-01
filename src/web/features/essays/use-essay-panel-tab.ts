import { z } from "zod";
import { createBrowserPreferences } from "@/web/shared/browser-preferences.ts";
import { useBrowserPreference } from "@/web/shared/use-browser-preference.ts";

const ESSAY_PANEL_TAB = z.enum(["essay", "notes", "timer"]);
type EssayPanelTab = z.infer<typeof ESSAY_PANEL_TAB>;
// The name from before goals, so that browsers keep the choice they saved.
const STORAGE_KEY = "grimoire-panel-tab";

const preferences = createBrowserPreferences((stored) => ESSAY_PANEL_TAB.safeParse(stored).data);

function selectEssayPanelTab(value: unknown): void {
  const tab = ESSAY_PANEL_TAB.safeParse(value).data;
  if (tab === undefined) {
    return;
  }
  preferences.write(STORAGE_KEY, tab);
}

function useEssayPanelTab(): EssayPanelTab {
  return useBrowserPreference(preferences, STORAGE_KEY) ?? "essay";
}

export type { EssayPanelTab };
export { ESSAY_PANEL_TAB, selectEssayPanelTab, useEssayPanelTab };
