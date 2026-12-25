import { useEffect, useRef } from "react";

const CHANNEL = "timer";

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
