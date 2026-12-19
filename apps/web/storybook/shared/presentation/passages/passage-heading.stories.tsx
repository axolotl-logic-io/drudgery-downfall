import {
  PassageCount,
  PassageCountSeparator,
  PassageEmpty,
  PassageHeader,
  PassageSection,
  PassageTitle,
} from "@/shared/presentation/passages/passage-heading.tsx";
import { BackLink } from "@/shared/presentation/ui/back-link.tsx";
import preview from "../../../../.storybook/preview.tsx";

const meta = preview.meta({
  title: "Presentation/Passages/Passage Heading",
  component: PassageHeader,
  tags: ["autodocs"],
  args: {
    title: "Tasks",
    count: "4 tasks",
    back: <BackLink href="/grimoires/thesis">Thesis</BackLink>,
    actions: (
      <button className="min-h-target px-2" type="button">
        Settings
      </button>
    ),
  },
});

export const Header = meta.story({});

export const LongTitle = meta.story({
  args: {
    title: "Herbariums and local knowledge across three centuries",
    count: "12 notes",
  },
});

export const Parts = meta.story({
  render: () => (
    <div className="flex flex-col gap-4">
      <PassageTitle count="2 dates" title="Deadlines" />
      <p>
        Due Friday <PassageCountSeparator /> in 3 days
      </p>
      <p>
        Field Notes<PassageCount>8 notes</PassageCount>
      </p>
      <PassageEmpty>No tasks yet. Add one above.</PassageEmpty>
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
