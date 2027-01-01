import { ROOT } from "@/cli/base/repository-root.mts";
import { type LocalDatabase, localDatabase } from "@/cli/drudgery-db/shared/database-names.mts";

/** One more database for a server test, named after the suite's own. */
function scratchDatabase(suffix: string): LocalDatabase {
  const database = localDatabase("server", ROOT);
  const name = `${database.name}_${suffix}`;
  return { ...database, name, url: new URL(`/${name}`, database.url).href };
}

export { scratchDatabase };
