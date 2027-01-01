import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT: string = resolve(fileURLToPath(import.meta.url), "../../../..");

export { ROOT };
