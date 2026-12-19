import { AppearanceChoices } from "@/client/features/appearance/appearance-choices.tsx";
import preview from "../../../.storybook/preview.tsx";
import { appearanceChoicesFixture } from "./appearance-choices.fixture.tsx";

const meta = preview.meta({
  title: "Features/Appearance/Theme Choices",
  component: AppearanceChoices,
  tags: ["autodocs"],
});

export const Settings = meta.story({ render: appearanceChoicesFixture });
