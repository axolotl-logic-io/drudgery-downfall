// The checkout's root folder, for scripts and tests that read files or start
// commands there, whatever folder they run in.
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT: string = dirname(dirname(fileURLToPath(import.meta.url)));

export { ROOT };
