// Every Home widget pinned, each in a row of its own, in the order Home
// lists them. A new user pins nothing, so tests of Home's widgets, rather
// than of pinning them, start their user with these pins.
import { HOME_WIDGET, type HomePin } from "@/domain/features/home/home-pins.ts";

const EVERY_HOME_PIN: readonly HomePin[] = HOME_WIDGET.options.map(
  (id, row) => ({ id, row }),
);

export { EVERY_HOME_PIN };
