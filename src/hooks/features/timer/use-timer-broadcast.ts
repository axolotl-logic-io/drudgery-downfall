import { useEffect, useRef } from "react";

const CHANNEL = "timer";

// Gives data to the site's other open tabs, and theirs to onData. A hidden tab
// never asks the server, but it may be the one that plays the timer's sounds.
function useTimerBroadcast(
  data: unknown,
  onData: (data: unknown) => void,
): void {
  const channelRef = useRef<BroadcastChannel | undefined>(undefined);
  useEffect((): (() => void) => {
    const channel = new BroadcastChannel(CHANNEL);
    channel.addEventListener("message", (event) => {
      onData(event.data);
    });
    channelRef.current = channel;
    return (): void => {
      channel.close();
    };
  }, [onData]);
  useEffect(() => {
    channelRef.current?.postMessage(data);
  }, [data]);
}

export { useTimerBroadcast };
