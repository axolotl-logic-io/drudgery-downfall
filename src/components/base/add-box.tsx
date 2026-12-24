import type { ComponentProps, JSX, ReactNode } from "react";
import { Alert } from "@/components/base/form-message.tsx";
import { Icon } from "@/components/base/icon.tsx";
import { mergeClasses } from "@/components/base/merge-classes.ts";

function AddBox(props: Omit<ComponentProps<"form">, "className">): JSX.Element {
  return (
    <form
      {...props}
      className="flex min-w-0 flex-col rounded-box border border-line bg-field p-3.5 inset-shadow-add-box"
    />
  );
}

function AddBoxRow({
  icon,
  cadence = false,
  children,
}: {
  readonly icon: ComponentProps<typeof Icon>["name"];
  readonly cadence?: boolean;
  readonly children: ReactNode;
}): JSX.Element {
  return (
    <div
      className={mergeClasses(
        "grid grid-cols-control-row items-center gap-2.5",
        cadence === true &&
          "@container max-sm:[&>input]:col-span-2 sm:grid-cols-add-box-cadence",
      )}
    >
      <Icon className="mx-1" name={icon} tone="primary" />
      {children}
    </div>
  );
}

function AddBoxField(
  props: Omit<ComponentProps<"input">, "className">,
): JSX.Element {
  return (
    <input
      {...props}
      className="min-h-target w-full min-w-0 border-line border-b-(length:--rule-width) bg-transparent px-1 text-base text-foreground placeholder:text-muted placeholder:italic focus-visible:border-primary disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-danger sm:text-lg"
    />
  );
}

// What to write in the box.
function AddBoxHint(
  props: Omit<ComponentProps<"p">, "className">,
): JSX.Element {
  return <p {...props} className="mt-4 text-sm text-muted" />;
}

// Why the box didn't take what the user wrote.
function AddBoxError(
  props: Pick<ComponentProps<typeof Alert>, "id" | "children">,
): JSX.Element {
  return <Alert {...props} className="mt-4" variant="inline" />;
}

export { AddBox, AddBoxError, AddBoxField, AddBoxHint, AddBoxRow };
