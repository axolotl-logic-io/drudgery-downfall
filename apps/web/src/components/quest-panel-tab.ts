import { z } from "zod";
import {
  createBrowserPreferences,
  useBrowserPreference,
} from "@/browser-preferences.ts";

// The quest panel's tabs. Older saved Quest and Fight values use the
// default for the current page.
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

// The tab the quest panel shows: the last one chosen in this browser, or
// Essay beside an essay and Timer elsewhere. Essay falls back to Timer
// where there is no essay.
function useQuestPanelTab(essay: boolean): QuestPanelTab {
  const tab = useBrowserPreference(preferences, STORAGE_KEY);
  if (tab === undefined) {
    if (essay) {
      return "essay";
    }
    return "timer";
  }
  if (tab === "essay" && !essay) {
    return "timer";
  }
  return tab;
}

export type { QuestPanelTab };
export { selectQuestPanelTab, useQuestPanelTab };
