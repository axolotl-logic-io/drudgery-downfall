// Domain ids for tests, which cannot write a branded id as a literal. Each
// function makes a new random id, or the id that a given value names, and
// throws instead of returning undefined. A new id type takes one more
// `sampleId` line.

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
// naming the function and the value, if it names none.
type SampleId<Id> = (value?: string) => Id;

// The function called name that makes ids with parse.
function sampleId<Id>(
  name: string,
  parse: (value: string) => Id | undefined,
): SampleId<Id> {
  return (value: string = crypto.randomUUID()): Id => {
    const id = parse(value);
    if (id === undefined) {
      throw new Error(`${name}: "${value}" is not a valid id`);
    }
    return id;
  };
}

const sampleUserId: SampleId<UserId> = sampleId(
  "sampleUserId",
  (value) => USER_ID.safeParse(value).data,
);
const sampleGrimoireId: SampleId<GrimoireId> = sampleId(
  "sampleGrimoireId",
  (value) => GRIMOIRE_ID.safeParse(value).data,
);

const samplePassageId: SampleId<PassageId> = sampleId(
  "samplePassageId",
  (value) => PASSAGE_ID.safeParse(value).data,
);

const sampleTaskId: SampleId<TaskId> = sampleId(
  "sampleTaskId",
  (value) => TASK_ID.safeParse(value).data,
);

const sampleNodeId: SampleId<NodeId> = sampleId(
  "sampleNodeId",
  (value) => NODE_ID.safeParse(value).data,
);

const sampleZoteroReferenceId: SampleId<ZoteroReferenceId> = sampleId(
  "sampleZoteroReferenceId",
  (value) => ZOTERO_REFERENCE_ID.safeParse(value).data,
);

export {
  sampleGrimoireId,
  sampleNodeId,
  samplePassageId,
  sampleTaskId,
  sampleUserId,
  sampleZoteroReferenceId,
};
