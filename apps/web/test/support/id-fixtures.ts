// Domain ids for tests, which cannot write a branded id as a literal. Each
// fixture makes a new random id, or the id that a given value names, and
// throws instead of returning undefined, so a test reads like the fixture it
// builds. Add a fixture for a new id type as one more `idFixture` line.

import { NODE_ID, type NodeId } from "@/domain/features/essays/outline.ts";
import {
  PASSAGE_ID,
  type PassageId,
} from "@/domain/features/passages/passage.ts";
import { TASK_ID, type TaskId } from "@/domain/features/passages/task.ts";
import {
  ZOTERO_REFERENCE_ID,
  type ZoteroReferenceId,
} from "@/domain/features/zotero/zotero.ts";
import {
  GRIMOIRE_ID,
  type GrimoireId,
  USER_ID,
  type UserId,
} from "@/domain/shared/ids.ts";

// Makes the id that value names, by default a new random UUID; throws,
// naming the fixture and the value, if it names none.
type IdFixture<Id> = (value?: string) => Id;

// The fixture called fixtureName that makes ids with parse.
function idFixture<Id>(
  fixtureName: string,
  parse: (value: string) => Id | undefined,
): IdFixture<Id> {
  return (value: string = crypto.randomUUID()): Id => {
    const id = parse(value);
    if (id === undefined) {
      throw new Error(`${fixtureName}: "${value}" is not a valid id`);
    }
    return id;
  };
}

const userIdFixture: IdFixture<UserId> = idFixture(
  "userIdFixture",
  (value) => USER_ID.safeParse(value).data,
);
const grimoireIdFixture: IdFixture<GrimoireId> = idFixture(
  "grimoireIdFixture",
  (value) => GRIMOIRE_ID.safeParse(value).data,
);

const passageIdFixture: IdFixture<PassageId> = idFixture(
  "passageIdFixture",
  (value) => PASSAGE_ID.safeParse(value).data,
);

const taskIdFixture: IdFixture<TaskId> = idFixture(
  "taskIdFixture",
  (value) => TASK_ID.safeParse(value).data,
);

const nodeIdFixture: IdFixture<NodeId> = idFixture(
  "nodeIdFixture",
  (value) => NODE_ID.safeParse(value).data,
);

const zoteroReferenceIdFixture: IdFixture<ZoteroReferenceId> = idFixture(
  "zoteroReferenceIdFixture",
  (value) => ZOTERO_REFERENCE_ID.safeParse(value).data,
);

export {
  grimoireIdFixture,
  nodeIdFixture,
  passageIdFixture,
  taskIdFixture,
  userIdFixture,
  zoteroReferenceIdFixture,
};
