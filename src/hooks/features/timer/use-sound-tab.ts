import { useEffect, useState } from "react";
import { canPlaySounds } from "@/components/features/sounds/sound-effects.ts";

// The lock that the tab which plays holds. Every tab of the site asks for it.
const SOUND_LOCK = "timer-sounds";

// Whether this tab plays the sounds of the account's timer, which every open
// tab follows. The tab that holds SOUND_LOCK does, until it closes or no
// longer wants to, and then another takes over. A tab asks for the lock once
// the browser lets it play sounds, which may wait for a click or a key. In a
// browser without the Web Locks API, every tab plays.
function useIsSoundTab(isWanted: boolean): boolean {
  const [isHolder, setHolder] = useState(false);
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
