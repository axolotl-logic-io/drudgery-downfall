import { WorksCitedText } from "@/components/features/zotero/works-cited-text.tsx";
import preview from "../../../../.storybook/preview.tsx";

const meta = preview.meta({
  component: WorksCitedText,
  args: {
    entry: [
      { text: "Ellis, Mara. ", italic: false },
      { text: "Herbariums and Local Knowledge", italic: true },
      {
        text: ". University Press, 2019, https://example.org/herbariums/local-knowledge.",
        italic: false,
      },
    ],
  },
});

export const Hanging = meta.story({});

export const Flat = meta.story({
  args: { hanging: false },
});
