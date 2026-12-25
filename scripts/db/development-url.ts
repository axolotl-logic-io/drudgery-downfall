// Prints the address of this checkout's development database, for
// `mise run dev`.
import { ROOT } from "#scripts/repository-root.mts";
import { developmentDatabase } from "./database-names.ts";

console.log(developmentDatabase(ROOT).url);
