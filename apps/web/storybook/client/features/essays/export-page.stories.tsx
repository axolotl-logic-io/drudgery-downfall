import { ExportPage } from "@/client/features/essays/export-page.tsx";
import type { EssayExport } from "@/shared/domain/essays/essay-export.ts";
import { NODE_ID } from "@/shared/domain/essays/outline.ts";
import { GRIMOIRE_ID } from "@/shared/domain/ids.ts";
import { PASSAGE_ID } from "@/shared/domain/passages/passage.ts";
import preview from "../../../../.storybook/preview.tsx";

const QUEST_ID = GRIMOIRE_ID.parse("22222222-2222-4222-8222-222222222401");
const ESSAY_ID = PASSAGE_ID.parse("22222222-2222-4222-8222-222222222402");
const SECTION_ONE = NODE_ID.parse("22222222-2222-4222-8222-222222222411");
const PARA_ONE = NODE_ID.parse("22222222-2222-4222-8222-222222222412");
const SECTION_TWO = NODE_ID.parse("22222222-2222-4222-8222-222222222413");
const PARA_TWO = NODE_ID.parse("22222222-2222-4222-8222-222222222414");

const POPULATED_ESSAY: EssayExport = {
  title: "Herbariums and Local Knowledge",
  body: [
    { id: SECTION_ONE, kind: "section", depth: 1, text: "Introduction" },
    {
      id: PARA_ONE,
      kind: "paragraph",
      text: "Nineteenth-century botanical field guides invited provincial collectors into a shared correspondence network (Shteir 112).",
    },
    {
      id: SECTION_TWO,
      kind: "section",
      depth: 1,
      text: "Marginalia and Dates",
    },
    {
      id: PARA_TWO,
      kind: "paragraph",
      text: "Pressed specimens kept dates of bloom alongside habitat notes, forming an archive of seasonal change across decades (Allen 48).",
    },
  ],
  omitted: [],
  worksCited: [
    {
      key: "allen",
      entry: [
        { text: "Allen, David Elliston. ", italic: false },
        { text: "The Naturalist in Britain: A Social History", italic: true },
        { text: ". Princeton UP, 1994.", italic: false },
      ],
    },
    {
      key: "shteir",
      entry: [
        { text: "Shteir, Ann B. ", italic: false },
        { text: "Cultivating Women, Cultivating Science", italic: true },
        { text: ". Johns Hopkins UP, 1996.", italic: false },
      ],
    },
  ],
};

const meta = preview.meta({
  title: "Features/Essays/Export Page",
  component: ExportPage,
  tags: ["autodocs"],
  args: {
    address: { questId: QUEST_ID, essayId: ESSAY_ID },
  },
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
