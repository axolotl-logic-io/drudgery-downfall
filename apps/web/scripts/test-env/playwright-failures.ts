import { relative } from "node:path";
import process from "node:process";
import type {
  FullConfig,
  Reporter,
  Suite,
  TestError,
} from "@playwright/test/reporter";
import { literalPattern, printRerun } from "./rerun-command.mts";
import { isBrowserStressRun } from "./suite-environment.ts";

type PlaywrightTask =
  | "test:system"
  | "test:system-integration"
  | "test:acceptance"
  | "test:playwright-helpers";

function taskForFile(file: string): PlaywrightTask | undefined {
  if (file.startsWith("test/system/")) {
    return "test:system";
  }
  if (file.startsWith("test/system-integration/")) {
    return "test:system-integration";
  }
  if (file.startsWith("test/acceptance/")) {
    return "test:acceptance";
  }
  if (file.startsWith("test/component-integration/stable/")) {
    return "test:playwright-helpers";
  }
  return undefined;
}

function reportFileError(error: TestError): void {
  if (error.location !== undefined) {
    const file = relative(process.cwd(), error.location.file);
    const task = taskForFile(file);
    if (task !== undefined) {
      printRerun(`mise run //apps/web:${task}`, [literalPattern(file)]);
    }
  }
}

class PlaywrightFailures implements Reporter {
  private suite: Suite | undefined;

  onBegin(_config: FullConfig, suite: Suite): void {
    this.suite = suite;
  }

  readonly onError = reportFileError;

  onEnd(): void {
    const reruns = new Map<
      string,
      { task: PlaywrightTask; project: string; filters: Set<string> }
    >();
    const failed =
      this.suite
        ?.allTests()
        .filter((test) => test.outcome() === "unexpected") ?? [];
    for (const test of failed) {
      const project = test.parent.project()?.name ?? "";
      const file = relative(process.cwd(), test.location.file);
      const task = taskForFile(file);
      if (task !== undefined) {
        const filter = `${literalPattern(file)}:${test.location.line}`;
        const key = `${task}:${project}`;
        const rerun = reruns.get(key) ?? {
          task,
          project,
          filters: new Set<string>(),
        };
        rerun.filters.add(filter);
        reruns.set(key, rerun);
      }
    }
    for (const { task, project, filters } of reruns.values()) {
      let command = `mise run //apps/web:${task}`;
      if (project === "webkit" && isBrowserStressRun()) {
        command = `PB_PLAYWRIGHT_ALL_WEBKIT_TESTS=1 ${command}`;
      }
      printRerun(command, [`--project=${project}`, ...filters]);
    }
  }
}

export default PlaywrightFailures;
