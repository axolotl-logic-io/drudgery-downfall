import { HOME_WIDGET, type HomePin } from "@/domain/features/home/home-pins.ts";

const EVERY_HOME_PIN: readonly HomePin[] = HOME_WIDGET.options.map(
  (id, row) => ({ id, row }),
);

export { EVERY_HOME_PIN };
