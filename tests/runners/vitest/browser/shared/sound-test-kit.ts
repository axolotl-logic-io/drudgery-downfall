import { vi } from "vitest";
import {
  SOUNDS,
  type SoundEffect,
} from "@/components/features/sounds/sound-effects.ts";

function listenForSounds(): () => readonly string[] {
  const played: string[] = [];
  vi.spyOn(HTMLMediaElement.prototype, "play").mockImplementation(
    function recordPlay(this: HTMLMediaElement): Promise<void> {
      if (this.src === "") {
        return Promise.resolve();
      }
      const { pathname } = new URL(this.src);
      const effect = Object.entries(SOUNDS).find(
        ([, { file }]) => file === pathname,
      );
      played.push(effect?.[0] ?? pathname);
      return Promise.resolve();
    },
  );
  return (): readonly string[] => [...played];
}

function effects(...names: readonly SoundEffect[]): readonly string[] {
  return names;
}

export { effects, listenForSounds };
