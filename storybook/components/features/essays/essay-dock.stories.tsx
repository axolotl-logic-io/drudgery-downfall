import preview from "#.storybook/preview.tsx";
import { Button } from "@/components/base/button.tsx";
import { EssayDock } from "@/components/features/essays/essay-dock.tsx";
import { ContextSheet } from "@/components/features/essays/paragraph-context.tsx";
import { ESSAY_COPY } from "@/copy/features/essays/essay.ts";

// The fixed control bar under a paragraph, or the sticky bar of an outline.
const meta = preview.meta({
  component: EssayDock,
});

export const ParagraphDock = meta.story({
  render: () => (
    <EssayDock label={ESSAY_COPY.paragraphDock} placement="fixed">
      <Button size="sm" docked={true} variant="secondary" icon="chevron-left">
        {ESSAY_COPY.previous}
      </Button>
      <ContextSheet busy={false} />
      <Button size="sm" docked={true} icon="sparkle">
        {ESSAY_COPY.cite}
      </Button>
      <Button size="sm" docked={true} variant="secondary" icon="chevron-right">
        {ESSAY_COPY.next}
      </Button>
    </EssayDock>
  ),
});
