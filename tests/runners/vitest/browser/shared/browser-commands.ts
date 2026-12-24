// For the browser tests: the types of the commands
// vitest.config.mts gives them, which run in the test runner, outside the
// page. A browser test calls them through `commands` from vitest/browser.
declare module "vitest/browser" {
  interface BrowserCommands {
    // Native touch input, in a touch-enabled browser project.
    tap: (selector: string) => Promise<void>;
    // Native upward wheel input over the rendered list.
    wheelUp: () => Promise<void>;
    // Switches the system's motion preference, as prefers-reduced-motion
    // reports it.
    reduceMotion: (reducedMotion: "reduce" | "no-preference") => Promise<void>;
  }
}

// Makes this file a module, so the declaration adds to vitest/browser's types
// instead of replacing them.
export {};
