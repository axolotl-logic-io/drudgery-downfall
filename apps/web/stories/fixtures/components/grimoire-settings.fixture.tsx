import type { JSX } from "react";
import { GrimoireSettings } from "@/client/features/grimoires/grimoire-settings.tsx";
import { FOX_GRIMOIRE } from "../app/grimoire-pages.fixture.ts";

function grimoireSettingsFixture(quest = FOX_GRIMOIRE): JSX.Element {
  return <GrimoireSettings quest={quest} />;
}

export { grimoireSettingsFixture };
