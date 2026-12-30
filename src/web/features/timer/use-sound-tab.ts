import { useEffect, useState } from "react";
import { canPlaySounds } from "@/web/features/sounds/sound-effects.ts";

const SOUND_LOCK = "timer-sounds";

function useIsSoundTab(isWanted: boolean): boolean {
  const [isHolder, setHolder] = useState(false);
  // react-doctor-disable-next-line react-doctor/no-set-state-after-await-in-effect -- ask() checks the signal after it waits
  useEffect((): (() => void) | undefined => {
    if (!isWanted) {
      return undefined;
    }
    const wanted = new AbortController();
    const { signal } = wanted;
    let hasAsked = false;
    function hold(): Promise<void> {
      const released = Promise.withResolvers<void>();
      signal.addEventListener("abort", () => {
        released.resolve();
      });
      setHolder(true);
      return released.promise;
    }
    async function ask(): Promise<void> {
      if (hasAsked) {
        return;
      }
      const canPlay = await canPlaySounds();
      if (!canPlay || hasAsked || signal.aborted) {
        return;
      }
      hasAsked = true;
      if (navigator.locks === undefined) {
        setHolder(true);
        return;
      }
      await navigator.locks.request(SOUND_LOCK, { signal }, hold);
    }
    function askQuietly(): void {
      ask().catch(() => {
        // The tab stopped wanting the lock while it waited.
      });
    }
    askQuietly();
    globalThis.addEventListener("pointerup", askQuietly, { signal });
    globalThis.addEventListener("keydown", askQuietly, { signal });
    return (): void => {
      wanted.abort();
      setHolder(false);
    };
  }, [isWanted]);
  return isHolder;
}

export { SOUND_LOCK, useIsSoundTab };
