import type { JSX } from "react";
import { fn } from "storybook/test";
import { CheckableFields } from "@/components/features/zotero/checkable-fields.tsx";
import preview from "../../../../.storybook/preview.tsx";
import { StoryState } from "../../../fixtures/story-state.tsx";

function fields(
  isCheckable: boolean,
  onCheckable: (next: boolean) => void,
): JSX.Element {
  return (
    <form>
      <CheckableFields
        checkable={isCheckable}
        onCheckable={onCheckable}
        tag="read"
      />
    </form>
  );
}

const meta = preview.meta({
  component: CheckableFields,
  tags: ["autodocs"],
  args: { checkable: false, tag: undefined, onCheckable: fn() },
});

export const Off = meta.story({});

export const On = meta.story({
  args: { checkable: true, tag: "read" },
});

export const Toggles = meta.story({
  render: () => <StoryState initial={false} view={fields} />,
});
