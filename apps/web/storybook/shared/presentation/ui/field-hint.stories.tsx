import { FieldHint } from "@/shared/presentation/ui/field-hint.tsx";
import preview from "../../../../.storybook/preview.tsx";

const meta = preview.meta({
  title: "Shared UI/Field Hint",
  component: FieldHint,
  tags: ["autodocs"],
  args: { children: "Choose a name you will recognize in your library." },
});

export const Paragraph = meta.story({});

export const FigureCaption = meta.story({
  render: () => (
    <figure>
      <div className="h-16 rounded-box border border-line" />
      <FieldHint as="figcaption">The timer as your stream shows it.</FieldHint>
    </figure>
  ),
});
