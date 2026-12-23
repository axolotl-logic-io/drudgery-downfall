import { ExportPage } from "@/components/features/essays/export-page.tsx";
import preview from "../../../../.storybook/preview.tsx";
import { POPULATED_ESSAY } from "../../../fixtures/essay-export.ts";

const meta = preview.meta({
  component: ExportPage,
  tags: ["autodocs"],
});

export const Populated = meta.story({
  args: {
    essay: POPULATED_ESSAY,
  },
});

export const Empty = meta.story({
  args: {
    essay: {
      title: "Untitled Essay",
      body: [],
      omitted: [],
      worksCited: [],
    },
  },
});
