declare module "vitest/browser" {
  interface BrowserCommands {
    tap: (selector: string) => Promise<void>;
    wheelUp: () => Promise<void>;
    reduceMotion: (reducedMotion: "reduce" | "no-preference") => Promise<void>;
  }
}

// Makes this file a module, so the declaration adds to vitest/browser's types
// instead of replacing them.
export {};
