import preview from "#.storybook/preview.tsx";
import { EssayPage } from "@/components/features/essays/essay-page.tsx";
import { NODE_ID, type OutlineNode } from "@/domain/features/essays/outline.ts";
import { PASSAGE_ID } from "@/domain/features/passages/passage.ts";
import { GRIMOIRE_ID, USER_ID } from "@/domain/shared/ids.ts";

const GRIMOIRE = GRIMOIRE_ID.parse("22222222-2222-4222-8222-222222222201");
const ESSAY_ID = PASSAGE_ID.parse("22222222-2222-4222-8222-222222222202");
const VIEWER = USER_ID.parse("22222222-2222-4222-8222-222222222203");

const INTRO_SECTION = NODE_ID.parse("22222222-2222-4222-8222-222222222211");
const INTRO_PARA = NODE_ID.parse("22222222-2222-4222-8222-222222222212");
const ARCHIVES_SECTION = NODE_ID.parse("22222222-2222-4222-8222-222222222213");
const HERBARIUM_SUBSECTION = NODE_ID.parse(
  "22222222-2222-4222-8222-222222222214",
);
const ARCHIVES_PARA = NODE_ID.parse("22222222-2222-4222-8222-222222222215");
const CONCLUSION_PARA = NODE_ID.parse("22222222-2222-4222-8222-222222222216");

const POPULATED_NODES: readonly OutlineNode[] = [
  {
    id: INTRO_SECTION,
    parentId: null,
    kind: "section",
    name: "Introduction",
  },
  {
    id: INTRO_PARA,
    parentId: INTRO_SECTION,
    kind: "paragraph",
    content:
      "Nineteenth-century botanical field guides turned private specimen cabinets into a shared civic archive of local flora, inviting ordinary walkers to record seasonal shifts across parish boundaries.",
  },
  {
    id: ARCHIVES_SECTION,
    parentId: null,
    kind: "section",
    name: "Field Notes and Pressed Specimens",
  },
  {
    id: HERBARIUM_SUBSECTION,
    parentId: ARCHIVES_SECTION,
    kind: "section",
    name: "Herbarium Labeling Practices",
  },
  {
    id: ARCHIVES_PARA,
    parentId: HERBARIUM_SUBSECTION,
    kind: "paragraph",
    content:
      "Collectors glued small paper slips beside each pressed stem noting elevation, soil dampness, and the date of bloom so later readers could trace microclimates over decades.",
  },
  {
    id: CONCLUSION_PARA,
    parentId: null,
    kind: "paragraph",
    content:
      "Read together, these marginal dates still offer an unexpectedly precise record of nineteenth-century springs.",
  },
];

const meta = preview.meta({
  component: EssayPage,
  args: {
    address: { grimoireId: GRIMOIRE, essayId: ESSAY_ID },
    viewer: VIEWER,
  },
});

export const OutlineWithGoal = meta.story({
  args: {
    outline: {
      nodes: POPULATED_NODES,
      previews: {
        [INTRO_PARA]:
          "Nineteenth-century botanical field guides turned private specimen cabinets into…",
        [ARCHIVES_PARA]:
          "Collectors glued small paper slips beside each pressed stem…",
        [CONCLUSION_PARA]:
          "Read together, these marginal dates still offer an unexpectedly…",
      },
      lastEdited: ARCHIVES_PARA,
      wordGoal: 600,
    },
  },
});

export const EmptyOutline = meta.story({
  args: {
    outline: {
      nodes: [],
      previews: {},
      lastEdited: undefined,
      wordGoal: null,
    },
  },
});
