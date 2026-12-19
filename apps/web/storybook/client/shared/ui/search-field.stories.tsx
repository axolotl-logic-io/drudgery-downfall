import type { JSX } from "react";
import { fn } from "storybook/test";
import { SearchField } from "@/client/shared/ui/search-field.tsx";
import preview from "../../../../.storybook/preview.tsx";
import { StoryState } from "../../../fixtures/story-state.tsx";

function search(value: string, change: (next: string) => void): JSX.Element {
  return (
    <SearchField label="Search notes" onValueChange={change} value={value} />
  );
}

const meta = preview.meta({
  title: "Shared UI/Search Field",
  component: SearchField,
  tags: ["autodocs"],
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

export const Library = meta.story({
  args: { frame: "library", label: "Search the library" },
});

export const Typing = meta.story({
  render: () => <StoryState initial="archive" view={search} />,
});
