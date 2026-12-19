import React, { type JSX } from "react";
import { EssayPage } from "@/client/features/essays/essay-page.tsx";
import { NODE_ID, type OutlineNode } from "@/shared/domain/essays/outline.ts";
import { PASSAGE_ID } from "@/shared/domain/passages/passage.ts";
import {
  grimoireIdFixture,
  userIdFixture,
} from "../../../test/support/id-fixtures.ts";

const GRIMOIRE = grimoireIdFixture();

const ESSAY = PASSAGE_ID.parse(crypto.randomUUID());

const VIEWER = userIdFixture();

const INTRO: Extract<OutlineNode, { kind: "section" }> = {
  id: NODE_ID.parse(crypto.randomUUID()),
  kind: "section",
  parentId: null,
  name: "Introduction",
};

const SECOND: Extract<OutlineNode, { kind: "paragraph" }> = {
  id: NODE_ID.parse(crypto.randomUUID()),
  kind: "paragraph",
  parentId: INTRO.id,
  content: "Maps of the river.",
};
const Activity: typeof React.Activity = React.Activity;

function essayActivityFixture(
  essay: JSX.Element,
  mode: "visible" | "hidden",
): JSX.Element {
  return <Activity mode={mode}>{essay}</Activity>;
}

function essayPageFixture({
  nodes,
}: {
  readonly nodes: readonly OutlineNode[];
}): JSX.Element {
  return (
    <EssayPage
      address={{ questId: GRIMOIRE, essayId: ESSAY }}
      viewer={VIEWER}
      outline={{ nodes, lastEdited: SECOND.id, wordGoal: null }}
    />
  );
}

export {
  ESSAY,
  essayActivityFixture,
  essayPageFixture,
  GRIMOIRE,
  INTRO,
  SECOND,
};
