import { type SQL, sql } from "drizzle-orm";
import type { GoldDrop } from "@/domain/features/potions/potions.ts";

/** A random amount of gold, which differs for each row of a statement. */
function droppedGold({ least, most }: GoldDrop): SQL {
  return sql`${least}::int + floor(random() * ${most - least + 1}::int)::int`;
}

export { droppedGold };
