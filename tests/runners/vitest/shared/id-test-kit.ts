// Domain ids for tests, which cannot write a branded id as a literal. Each
// function makes a new random id, or the id that a given value names.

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

function sampleUserId(value: string = crypto.randomUUID()): UserId {
  return USER_ID.parse(value);
}

function sampleGrimoireId(value: string = crypto.randomUUID()): GrimoireId {
  return GRIMOIRE_ID.parse(value);
}

function samplePassageId(value: string = crypto.randomUUID()): PassageId {
  return PASSAGE_ID.parse(value);
}

function sampleTaskId(value: string = crypto.randomUUID()): TaskId {
  return TASK_ID.parse(value);
}

function sampleNodeId(value: string = crypto.randomUUID()): NodeId {
  return NODE_ID.parse(value);
}

function sampleZoteroReferenceId(
  value: string = crypto.randomUUID(),
): ZoteroReferenceId {
  return ZOTERO_REFERENCE_ID.parse(value);
}

export {
  sampleGrimoireId,
  sampleNodeId,
  samplePassageId,
  sampleTaskId,
  sampleUserId,
  sampleZoteroReferenceId,
};
