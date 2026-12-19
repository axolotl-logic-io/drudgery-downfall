import type { JSX } from "react";
import { fn } from "storybook/test";
import { CheckableFields } from "@/client/shared/zotero/checkable-fields.tsx";
import preview from "../../../../.storybook/preview.tsx";
import { StoryState } from "../../../fixtures/story-state.tsx";

function fields(
  checkable: boolean,
  onCheckable: (next: boolean) => void,
): JSX.Element {
  return (
    <form>
      <CheckableFields
        checkable={checkable}
        onCheckable={onCheckable}
        tag="read"
      />
    </form>
  );
}

const meta = preview.meta({
  title: "Shared UI/Zotero Checkable Fields",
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
