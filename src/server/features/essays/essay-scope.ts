// Which essays a query may reach, and what a write to one essay carries.
import { and, eq } from "drizzle-orm";
import type { EssayAddress } from "@/domain/features/essays/essay-address.ts";
import type { GrimoireId, UserId } from "@/domain/shared/ids.ts";
import type { Transaction } from "@/server/shared/db/client.ts";
import { passageOpenTo } from "@/server/shared/db/owner-scope.ts";
import { passages } from "@/server/shared/db/tables/passages.ts";

interface EssayWrite {
  readonly tx: Transaction;
  readonly address: EssayAddress;
  readonly user: UserId;
  readonly at: Date;
}

// The grimoire's essays, when it is open to user.
function grimoireEssayScope(
  user: UserId,
  grimoireId: GrimoireId,
): ReturnType<typeof and> {
  return and(
    eq(passages.grimoireId, grimoireId),
    eq(passages.type, "essay"),
    passageOpenTo(user),
  );
}

// The essay at address, when it is open to user.
function essayScope(
  user: UserId,
  { grimoireId, essayId }: EssayAddress,
): ReturnType<typeof and> {
  return and(eq(passages.id, essayId), grimoireEssayScope(user, grimoireId));
}

export type { EssayWrite };
export { essayScope };
