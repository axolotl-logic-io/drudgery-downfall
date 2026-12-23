import { HOME_PINS, type HomePin } from "@/domain/features/home/home-pins.ts";

// The user's saved pins. Nothing is pinned until the user pins it.
function homePins(saved: unknown): readonly HomePin[] {
  return HOME_PINS.safeParse(saved).data ?? [];
}

export { homePins };
