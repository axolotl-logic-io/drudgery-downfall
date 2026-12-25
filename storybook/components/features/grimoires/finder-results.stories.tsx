import preview from "#.storybook/preview.tsx";
import { Icon } from "@/components/base/icon.tsx";
import {
  FinderLink,
  FinderRow,
  FinderTag,
} from "@/components/features/grimoires/finder-results.tsx";

const RESULTS = [
  { name: "Thesis", tag: "Shared", href: "/grimoires/thesis" },
  { name: "Garden", tag: "Private", href: "/grimoires/garden" },
  {
    name: "Herbariums and local knowledge across three centuries",
    tag: "Essay",
    href: "/grimoires/herbariums",
  },
] as const;

const meta = preview.meta({
  component: FinderRow,
});

export const Rows = meta.story({
  render: () => (
    <ul>
      {RESULTS.map((result) => (
        <FinderRow key={result.name}>
          <Icon name="list-task" />
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <FinderLink href={result.href}>{result.name}</FinderLink>
            <FinderTag>{result.tag}</FinderTag>
          </div>
        </FinderRow>
      ))}
    </ul>
  ),
});
