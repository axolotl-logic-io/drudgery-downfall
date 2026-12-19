import type { ComponentType, JSX } from "react";
import { TrailBand } from "@/server/views/site/trail-band.tsx";
import { LIBRARY_PATH } from "@/shared/domain/routes.ts";
import type { Breadcrumb } from "@/shared/presentation/breadcrumb.ts";
import { grimoirePath } from "@/shared/presentation/grimoires/grimoire-path.ts";
import preview from "../../../../.storybook/preview.tsx";
import { THESIS_ID } from "../../../fixtures/passages.ts";

const LONG_TITLE =
  "Chapter two: the argument for a longer, more careful account of the sources";
const DUE_DETAILS: JSX.Element = (
  <span className="text-muted text-sm">Due 2026-04-15</span>
);
const EDIT_ACTION: JSX.Element = (
  <button className="text-sm underline" type="button">
    Edit title
  </button>
);
const SINGLE: readonly Breadcrumb[] = [{ label: "Timer" }];
const NESTED: readonly Breadcrumb[] = [
  { label: "Library", href: LIBRARY_PATH },
  { label: "Thesis", href: grimoirePath(THESIS_ID) },
  { label: "Chapter two draft" },
];
const WITH_DETAILS: readonly Breadcrumb[] = [
  { label: "Library", href: LIBRARY_PATH },
  { label: "Thesis", href: grimoirePath(THESIS_ID) },
  { label: "Chapter two draft", details: DUE_DETAILS, action: EDIT_ACTION },
];
const WITH_ACTION: readonly Breadcrumb[] = [
  { label: "Library", href: LIBRARY_PATH },
  { label: "Thesis", href: grimoirePath(THESIS_ID) },
  { label: "Chapter two draft", action: EDIT_ACTION },
];
const LONG: readonly Breadcrumb[] = [
  { label: "Library", href: LIBRARY_PATH },
  { label: "Thesis", href: grimoirePath(THESIS_ID) },
  { label: LONG_TITLE },
];

// A header's frame, so the band takes the header's full width.
function headerFrame(Story: ComponentType): JSX.Element {
  return (
    <header className="flex w-full min-w-0">
      <Story />
    </header>
  );
}

// The trail band in a page's header: the links to the pages above the
// current page, then the current page's name.
const meta = preview.meta({
  title: "Views/Site/Trail Band",
  component: TrailBand,
  tags: ["autodocs"],
  args: { items: NESTED },
  decorators: [headerFrame],
});

export const TopLevel = meta.story({ args: { items: SINGLE } });

export const Nested = meta.story({});

export const CompactTitle = meta.story({ args: { compactTitle: true } });

export const WithDetails = meta.story({ args: { items: WITH_DETAILS } });

export const WithAction = meta.story({ args: { items: WITH_ACTION } });

export const LongTitle = meta.story({ args: { items: LONG } });
