import { commands, type Locator, page, userEvent } from "vitest/browser";
import {
  nextRenderingUpdate as renderFrame,
  settle,
} from "#tests/shared/stable/in-page.ts";

interface ViewportSize {
  readonly width: number;
  readonly height: number;
}

const LAPTOP_VIEWPORT: ViewportSize = { width: 1280, height: 720 };

const PHONE_VIEWPORT: ViewportSize = { width: 390, height: 844 };

async function settled(
  target?: Locator | Element | Document,
  description = "The page",
): Promise<void> {
  if (target === undefined) {
    await settle({ description });
  } else if (target instanceof Node) {
    await settle({ target, description });
  } else {
    await settle({ target: target.element(), description });
  }
}

function boxOfNow(target: Element | Locator): DOMRect {
  if (target instanceof Element) {
    return target.getBoundingClientRect();
  }
  return target.element().getBoundingClientRect();
}

async function boxOf(target: Element | Locator): Promise<DOMRect> {
  await settled();
  return boxOfNow(target);
}

async function nextRenderingUpdate(): Promise<void> {
  await renderFrame();
}

async function reduceMotion(
  reducedMotion: "reduce" | "no-preference" = "reduce",
): Promise<void> {
  await commands.reduceMotion(reducedMotion);
  await nextRenderingUpdate();
}

const VIEWPORT_DEADLINE_MS = 3000;

async function setViewport({ width, height }: ViewportSize): Promise<void> {
  await page.viewport(width, height);
  if (window.innerWidth !== width || window.innerHeight !== height) {
    const resized = Promise.withResolvers<void>();
    function onResize(): void {
      if (window.innerWidth === width && window.innerHeight === height) {
        resized.resolve();
      }
    }
    window.addEventListener("resize", onResize);
    const timer = setTimeout(() => {
      resized.reject(
        new Error(`Viewport never reached ${width} × ${height} CSS px`),
      );
    }, VIEWPORT_DEADLINE_MS);
    try {
      await resized.promise;
    } finally {
      clearTimeout(timer);
      window.removeEventListener("resize", onResize);
    }
  }
  await settled();
}

async function click(target: Locator | Element): Promise<void> {
  if (target instanceof Element) {
    await userEvent.click(target);
  } else {
    await target.click();
  }
}

async function press(key: string): Promise<void> {
  await userEvent.keyboard(key);
}

// maxLength cuts typed text, but not fill's.
async function retype(field: Locator, text: string): Promise<void> {
  await field.fill("");
  await userEvent.type(field, text);
}

function pasteText(target: Locator, text: string, html?: string): void {
  const types = new Map([["text/plain", text]]);
  if (html !== undefined) {
    types.set("text/html", html);
  }
  const clipboardData = new DataTransfer();
  for (const [type, value] of types) {
    clipboardData.setData(type, value);
  }
  const paste = new ClipboardEvent("paste", {
    clipboardData,
    bubbles: true,
    cancelable: true,
  });
  target.element().dispatchEvent(paste);
}

async function shown(target: Locator): Promise<void> {
  await target.findElement();
}

async function gone(target: Locator): Promise<void> {
  await settled();
  if (target.query() !== null) {
    throw new Error(`${target.toString()} is still present`);
  }
}

export type { ViewportSize };
export {
  boxOf,
  boxOfNow,
  click,
  gone,
  LAPTOP_VIEWPORT,
  nextRenderingUpdate,
  PHONE_VIEWPORT,
  pasteText,
  press,
  reduceMotion,
  retype,
  settled,
  setViewport,
  shown,
};
