import { z } from "zod";
import { createBrowserPreferences } from "@/client/shared/browser-preferences.ts";
import { useBrowserPreference } from "@/client/shared/use-browser-preference.ts";

const ESSAY_PANEL_TAB = z.enum(["essay", "notes", "timer"]);
type EssayPanelTab = z.infer<typeof ESSAY_PANEL_TAB>;
const STORAGE_KEY = "grimoire-panel-tab";

const preferences = createBrowserPreferences(
  (stored) => ESSAY_PANEL_TAB.safeParse(stored).data,
);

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
