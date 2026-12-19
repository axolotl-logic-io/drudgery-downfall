// Every Home section pinned, each in a row of its own, in the order Home
// lists them. A new user pins nothing, so tests of Home's sections, rather
// than of pinning them, start their user with these pins.
import { HOME_SECTION, type HomePin } from "@/shared/domain/home/home-pins.ts";

const EVERY_HOME_PIN: readonly HomePin[] = HOME_SECTION.options.map(
  (id, row) => ({ id, row }),
);

export { EVERY_HOME_PIN };
