type AfterTask<Result> = Promise<Result> | (() => Result | Promise<Result>);

let pending: Promise<void>[] | undefined;

function beginAfterTasks(): void {
  pending = [];
}

function pendingTasks(): Promise<void>[] {
  if (pending === undefined) {
    throw new Error("After tasks are only available during a server test");
  }
  return pending;
}

function ignoreOutcome(): void {
  // Only that the task has settled matters.
}

function run<Result>(task: AfterTask<Result>): Promise<Result> {
  if (typeof task === "function") {
    return Promise.resolve().then(task);
  }
  return task;
}

function after<Result>(task: AfterTask<Result>): void {
  pendingTasks().push(run(task).then(ignoreOutcome, ignoreOutcome));
}

async function afterTasksDone(): Promise<void> {
  const started = pendingTasks().splice(0);
  if (started.length === 0) {
    return;
  }
  await Promise.all(started);
  await afterTasksDone();
}

async function endAfterTasks(): Promise<void> {
  await afterTasksDone();
  pending = undefined;
}

export { after, afterTasksDone, beginAfterTasks, endAfterTasks };
