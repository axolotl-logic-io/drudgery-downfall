import { EssayDock } from "@/client/features/essays/essay-dock.tsx";
import { Button } from "@/client/shared/ui/button.tsx";
import preview from "../../../../.storybook/preview.tsx";

// The fixed control bar under a paragraph, or the sticky bar of an outline.
const meta = preview.meta({
  title: "Features/Essays/Essay Dock",
  component: EssayDock,
  tags: ["autodocs"],
});

export const ParagraphDock = meta.story({
  render: () => (
    <EssayDock label="Paragraph actions" paragraph={true}>
      <Button size="sm" variant="secondary" icon="sidebar">
        Context
      </Button>
      <Button size="sm" variant="primary">
        Save
      </Button>
    </EssayDock>
  ),
});
