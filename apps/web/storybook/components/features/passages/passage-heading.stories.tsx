import type { JSX } from "react";
import type { PartialStoryFn } from "storybook/internal/csf";
import {
  PassageEmpty,
  PassageHeader,
  PassageSection,
} from "@/components/features/passages/passage-heading.tsx";
import { PASSAGE_PAGE_COPY } from "@/copy/features/passages/passage-page.ts";
import preview from "../../../../.storybook/preview.tsx";

const meta = preview.meta({
  component: PassageHeader,
  // The header reaches into its page's side padding.
  decorators: [
    (Story: PartialStoryFn): JSX.Element => (
      <div className="px-4">
        <Story />
      </div>
    ),
  ],
  args: {
    count: "4 tasks",
    actions: (
      <button className="min-h-target px-2" type="button">
        Settings
      </button>
    ),
  },
});

export const Header = meta.story({});

export const CountOnly = meta.story({
  args: { count: "12 notes", actions: undefined },
});

export const Parts = meta.story({
  render: () => (
    <div className="flex flex-col gap-4">
      <PassageEmpty>{PASSAGE_PAGE_COPY.empty("task")}</PassageEmpty>
      <PassageSection count={3} title="Done">
        <ul className="px-2.5">
          <li>Draft the abstract</li>
          <li>Book the reading room</li>
          <li>Scan the 1890 ledger</li>
        </ul>
      </PassageSection>
    </div>
  ),
});
