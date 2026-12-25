import { z } from "zod";
import { HOME_PIN, type HomePin } from "@/domain/features/home/home-pins.ts";

const SAVED_PINS = z.array(z.unknown());

// The user's saved pins, without any that this build can't read. Nothing is
// pinned until the user pins it.
function homePins(saved: unknown): readonly HomePin[] {
  const pins = SAVED_PINS.safeParse(saved).data ?? [];
  return pins.flatMap((pin) => HOME_PIN.safeParse(pin).data ?? []);
}

export { homePins };
