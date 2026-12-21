import { PASSAGE_PAGE_COPY } from "@/shared/presentation/copy/passage-page.ts";
import {
  PassageCount,
  PassageCountSeparator,
  PassageEmpty,
  PassageHeader,
  PassageSection,
} from "@/shared/presentation/passages/passage-heading.tsx";
import preview from "../../../../.storybook/preview.tsx";

const meta = preview.meta({
  component: PassageHeader,
  tags: ["autodocs"],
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
      <p>
        Due Friday <PassageCountSeparator /> in 3 days
      </p>
      <p>
        Field Notes<PassageCount>8 notes</PassageCount>
      </p>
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
