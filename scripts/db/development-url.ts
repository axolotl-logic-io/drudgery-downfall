import { ROOT } from "#scripts/repository-root.mts";
import { developmentDatabase } from "./database-names.mts";

console.log(developmentDatabase(ROOT).url);
