// The server tests' global setup (vitest.config.mts): takes the server test
// database, which every checkout shares, then empties it and gives it the
// checkout's migrations, once, before any test file runs. The run keeps the
// database until its last test ends.
import { holdDatabase } from "./scripts/db/database-lock.ts";
import { localDatabase } from "./scripts/db/database-names.ts";
import { resetDatabase } from "./scripts/db/local-databases.ts";

export default async function setup(): Promise<() => Promise<void>> {
  const database = localDatabase("server");
  const hold = await holdDatabase(database);
  try {
    await resetDatabase(database);
  } catch (error) {
    await hold.release();
    throw error;
  }
  return hold.release;
}
