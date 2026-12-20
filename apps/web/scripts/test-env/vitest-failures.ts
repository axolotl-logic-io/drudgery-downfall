import { basename } from "node:path";
import process from "node:process";
import type { Reporter, TestModule } from "vitest/node";
import { literalPattern, printRerun } from "./rerun-command.mts";

function reportModule(module: TestModule): void {
  const failed = Array.from(module.children.allTests("failed"));
  const moduleFailed = module.errors().length > 0;
  if (!moduleFailed && failed.length === 0) {
    return;
  }

  const project = module.project.name;
  const app = `//apps/${basename(process.cwd())}`;
  let command = `mise run ${app}:test`;
  const args = [module.relativeModuleId];
  if (project === "server") {
    command = `mise run ${app}:test:server`;
  } else if (project.startsWith("ui-integration")) {
    command = `mise run ${app}:test:ui-integration`;
    args.push(
      "--project",
      project,
      "--browser",
      module.project.config.browser.name,
    );
  } else if (project !== "") {
    command = `mise run ${app}:test:repository`;
    args.push("--project", project);
  }

  const seed = module.project.vitest.getSeed();
  if (seed !== null) {
    // A test can fail because of an earlier test in the same shuffled file.
    printRerun(command, [
      ...args,
      "--sequence.shuffle",
      `--sequence.seed=${seed}`,
    ]);
    return;
  }

  if (failed.length > 0) {
    const names = failed.map((test) => literalPattern(test.fullName));
    printRerun(command, [
      ...args,
      "--testNamePattern",
      `^(?:${names.join("|")})$`,
    ]);
  }
  if (moduleFailed) {
    printRerun(command, args);
  }
}

function reportRun(modules: readonly TestModule[]): void {
  for (const module of modules) {
    reportModule(module);
  }
}

class VitestFailures implements Reporter {
  readonly onTestRunEnd = reportRun;
}

export default VitestFailures;
