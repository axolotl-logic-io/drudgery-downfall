interface Checkable {
  readonly id: string;
  readonly checkedOff: boolean;
}

function withCheck<Task extends Checkable>(
  tasks: readonly Task[],
  { id, checkedOff }: Checkable,
): readonly Task[] {
  return tasks.map((task) => {
    if (task.id === id) {
      return { ...task, checkedOff };
    }
    return task;
  });
}

export { withCheck };
