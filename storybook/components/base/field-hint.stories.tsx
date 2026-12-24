import preview from "#.storybook/preview.tsx";
import { FieldHint } from "@/components/base/field-hint.tsx";

const meta = preview.meta({
  component: FieldHint,
  args: { children: "Choose a name you will recognize in your grimoires." },
});

export const Paragraph = meta.story({});

export const FigureCaption = meta.story({
  render: () => (
    <figure>
      <div className="h-target rounded-box border border-line" />
      <FieldHint as="figcaption">The timer as your stream shows it.</FieldHint>
    </figure>
  ),
});
