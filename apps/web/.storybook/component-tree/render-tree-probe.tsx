import { type ReactNode, useEffect, useRef } from "react";
import { addons } from "storybook/preview-api";
import { componentIdOf } from "./component-registry.ts";
import { readRenderTree } from "./render-tree.ts";
import {
  RENDER_TREE_EVENT,
  RENDER_TREE_REQUEST,
} from "./render-tree-events.ts";

// Wraps a story and sends the render tree panel what the story renders, again
// whenever the page's DOM changes. It marks its place with an empty template
// element after the story, which takes no box and draws nothing.
function RenderTreeProbe({
  children,
}: {
  readonly children: ReactNode;
}): ReactNode {
  const markerRef = useRef<HTMLTemplateElement>(null);
  useEffect(() => {
    const marker = markerRef.current;
    if (marker === null) {
      return;
    }
    const channel = addons.getChannel();
    let frame = 0;
    let sent = "";
    function send(force: boolean): void {
      frame = 0;
      if (marker === null) {
        return;
      }
      const report = readRenderTree(marker, componentIdOf);
      const serialized = JSON.stringify(report);
      if (force || serialized !== sent) {
        sent = serialized;
        channel.emit(RENDER_TREE_EVENT, report);
      }
    }
    function schedule(): void {
      if (frame === 0) {
        frame = requestAnimationFrame(() => {
          send(false);
        });
      }
    }
    function resend(): void {
      send(true);
    }
    // Dialogs and menus render outside the story's element, so watch the
    // whole page.
    const observer = new MutationObserver(schedule);
    observer.observe(document.body, { childList: true, subtree: true });
    channel.on(RENDER_TREE_REQUEST, resend);
    schedule();
    return (): void => {
      observer.disconnect();
      channel.off(RENDER_TREE_REQUEST, resend);
      cancelAnimationFrame(frame);
    };
  }, []);
  return (
    <>
      {children}
      <template ref={markerRef} />
    </>
  );
}

export { RenderTreeProbe };
