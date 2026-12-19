import preview from "../../../../.storybook/preview.tsx";
import { Notice } from "./form-message.tsx";

const meta = preview.meta({
  title: "Shared UI/Notice",
  component: Notice,
  tags: ["autodocs"],
  args: { children: "This grimoire has no passages yet." },
});

export const Default = meta.story({});

export const LongMessage = meta.story({
  args: {
    children:
      "This grimoire has no passages yet. Add a note, task, or idea to begin shaping your draft.",
  },
});
