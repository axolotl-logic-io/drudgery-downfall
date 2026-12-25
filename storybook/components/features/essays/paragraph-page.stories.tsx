import type { ComponentProps, JSX } from "react";
import preview from "#.storybook/preview.tsx";
import { ADDRESS, INTRO_PARAGRAPH } from "#storybook/shared/essays.ts";
import type { PlayContext } from "#storybook/shared/play-open.ts";
import { StoryState } from "#storybook/shared/story-state.tsx";
import { Button } from "@/components/base/button.tsx";
import { ParagraphPage } from "@/components/features/essays/paragraph-page.tsx";
import type { ParagraphEditorView } from "@/domain/features/essays/paragraph.ts";

// The name of the story's own button, which isn't part of the page.
const REMOVE = "Story control: remove the paragraph";

const VIEW: ParagraphEditorView = {
  paragraphs: [INTRO_PARAGRAPH],
  index: 0,
  current: INTRO_PARAGRAPH,
  section: null,
  sectionId: null,
  sections: [],
  canJoin: false,
  collections: [],
};

const ARGS: ComponentProps<typeof ParagraphPage> = {
  address: ADDRESS,
  title: "Herbariums and Local Knowledge",
  target: { id: INTRO_PARAGRAPH.id },
  view: VIEW,
  children: null,
};

function removablePage(
  view: ParagraphEditorView | undefined,
  change: (next: ParagraphEditorView | undefined) => void,
): JSX.Element {
  return (
    <>
      <ParagraphPage {...ARGS} view={view} />
      <Button
        variant="link"
        size="sm"
        onClick={(): void => {
          change(undefined);
        }}
      >
        {REMOVE}
      </Button>
    </>
  );
}

// The page at a paragraph's address.
const meta = preview.meta({ component: ParagraphPage, args: ARGS });

export const Editing = meta.story({});

// Another person removes the paragraph, which the button under the page does
// here. The editor stays, and says that the paragraph is gone.
export const Removed = meta.story({
  render: () => (
    <StoryState<ParagraphEditorView | undefined>
      initial={VIEW}
      view={removablePage}
    />
  ),
  play: async ({ canvas, userEvent }: PlayContext): Promise<void> => {
    await userEvent.click(canvas.getByRole("button", { name: REMOVE }));
    await canvas.findByRole("alert");
  },
});
