import type { JSX } from "react";
import type { PartialStoryFn } from "storybook/internal/csf";
import preview from "#.storybook/preview.tsx";
import { t } from "#tests/shared/site-text.ts";
import {
  PassageEmpty,
  PassageSection,
} from "@/components/features/passages/passage-heading.tsx";

const meta = preview.meta({
  component: PassageSection,
  decorators: [
    (Story: PartialStoryFn): JSX.Element => (
      <div className="px-4">
        <Story />
      </div>
    ),
  ],
  args: {
    count: 3,
    title: "Done",
    children: (
      <ul className="px-2.5">
        <li>Draft the abstract</li>
        <li>Book the reading room</li>
        <li>Scan the 1890 ledger</li>
      </ul>
    ),
  },
});

export const Section = meta.story({});

export const Empty = meta.story({
  render: () => (
    <PassageEmpty>
      {t("taskWords.empty", {
        field: t("taskWords.addTask"),
        button: t("passagePage.add"),
      })}
    </PassageEmpty>
  ),
});
