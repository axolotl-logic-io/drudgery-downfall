import { z } from "zod";

const QUEST_STATUSES = ["active", "deleted"] as const;
const QUEST_STATUS = z.enum(QUEST_STATUSES);

type QuestStatus = z.infer<typeof QUEST_STATUS>;

export type { QuestStatus };
export { QUEST_STATUS, QUEST_STATUSES };
