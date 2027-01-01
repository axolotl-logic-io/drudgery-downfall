import { and, eq } from "drizzle-orm";
import type { EssayAddress } from "@/domain/features/essays/essay-address.ts";
import type { GoalId, UserId } from "@/domain/shared/ids.ts";
import type { Transaction } from "@/server/shared/db/client.ts";
import { passageOpenTo } from "@/server/shared/db/owner-scope.ts";
import { passages } from "@/server/shared/db/tables/passages.ts";

interface EssayWrite {
  readonly tx: Transaction;
  readonly address: EssayAddress;
  readonly user: UserId;
  readonly at: Date;
}

function goalEssayScope(user: UserId, goalId: GoalId): ReturnType<typeof and> {
  return and(eq(passages.goalId, goalId), eq(passages.type, "essay"), passageOpenTo(user));
}

function essayScope(user: UserId, { goalId, essayId }: EssayAddress): ReturnType<typeof and> {
  return and(eq(passages.id, essayId), goalEssayScope(user, goalId));
}

export type { EssayWrite };
export { essayScope };
