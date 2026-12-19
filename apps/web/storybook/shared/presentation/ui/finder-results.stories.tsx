import {
  FinderLink,
  FinderRow,
  FinderTag,
} from "@/shared/presentation/ui/finder-results.tsx";
import { Icon } from "@/shared/presentation/ui/icon.tsx";
import preview from "../../../../.storybook/preview.tsx";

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
  title: "Shared UI/Finder Results",
  component: FinderRow,
  tags: ["autodocs"],
});

export const Rows = meta.story({
  render: () => (
    <ul>
      {RESULTS.map((result) => (
        <FinderRow key={result.name}>
          <Icon name="compass" />
          <FinderLink href={result.href}>{result.name}</FinderLink>
          <FinderTag>{result.tag}</FinderTag>
        </FinderRow>
      ))}
    </ul>
  ),
});

export const Compact = meta.story({
  render: () => (
    <ul>
      {RESULTS.map((result) => (
        <FinderRow compact={true} key={result.name}>
          <Icon name="list-task" />
          <FinderLink compact={true} href={result.href}>
            {result.name}
          </FinderLink>
        </FinderRow>
      ))}
    </ul>
  ),
});
