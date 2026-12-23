import { Button } from "@/components/base/button.tsx";
import { EssayDock } from "@/components/features/essays/essay-dock.tsx";
import preview from "../../../../.storybook/preview.tsx";

// The fixed control bar under a paragraph, or the sticky bar of an outline.
const meta = preview.meta({
  component: EssayDock,
});

export const ParagraphDock = meta.story({
  render: () => (
    <EssayDock label="Paragraph actions" paragraph={true}>
      <Button size="sm" docked={true} variant="secondary" icon="sidebar">
        Context
      </Button>
      <Button size="sm" docked={true} variant="primary">
        Save
      </Button>
    </EssayDock>
  ),
});
