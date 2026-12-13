import { z } from "zod";
import {
  createBrowserPreferences,
  useBrowserPreference,
} from "@/browser-preferences.ts";

// The quest panel's tabs. Older saved Quest and Fight values use the
// default Essay tab.
const QUEST_PANEL_TAB = z.enum(["essay", "timer"]);
type QuestPanelTab = z.infer<typeof QUEST_PANEL_TAB>;
const STORAGE_KEY = "quest-panel-tab";

const preferences = createBrowserPreferences(
  (stored) => QUEST_PANEL_TAB.safeParse(stored).data,
  "latest",
);

// Chooses tab in every quest panel, and keeps it in this browser.
function selectQuestPanelTab(value: string): void {
  const tab = QUEST_PANEL_TAB.safeParse(value).data;
  if (tab === undefined) {
    return;
  }
  preferences.write(STORAGE_KEY, tab);
}

function useQuestPanelTab(): QuestPanelTab {
  return useBrowserPreference(preferences, STORAGE_KEY) ?? "essay";
}

export type { QuestPanelTab };
export { selectQuestPanelTab, useQuestPanelTab };
