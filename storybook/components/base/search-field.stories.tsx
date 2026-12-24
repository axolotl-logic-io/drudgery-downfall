import type { JSX } from "react";
import { fn } from "storybook/test";
import preview from "#.storybook/preview.tsx";
import { StoryState } from "#storybook/shared/story-state.tsx";
import { SearchField } from "@/components/base/search-field.tsx";

function search(value: string, change: (next: string) => void): JSX.Element {
  return (
    <SearchField label="Search notes" onValueChange={change} value={value} />
  );
}

const meta = preview.meta({
  component: SearchField,
  args: {
    label: "Search tasks",
    value: "",
    onValueChange: fn(),
  },
});

export const Empty = meta.story({});

export const WithShortcut = meta.story({
  args: { shortcut: "/" },
});

export const Raised = meta.story({
  args: { variant: "raised", label: "Search grimoires" },
});

export const Typing = meta.story({
  render: () => <StoryState initial="archive" view={search} />,
});
