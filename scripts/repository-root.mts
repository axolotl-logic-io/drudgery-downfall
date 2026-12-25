import { dirname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT: string = dirname(dirname(fileURLToPath(import.meta.url)));

export { ROOT };
