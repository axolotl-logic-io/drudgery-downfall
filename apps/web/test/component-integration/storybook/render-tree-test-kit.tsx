import { createContext, type JSX, type ReactNode } from "react";

// Components for the render tree test: a value passed down three levels, a
// wrapper that only hands its props on, and a context provided twice with
// a library component between.

interface Settings {
  readonly theme: string;
}

// The render tree names a context by its display name.
const ThemeContext = createContext("light");
ThemeContext.displayName = "Theme";
const INNER_TEXT = "Inner";

function Leaf({ settings }: { readonly settings: Settings }): JSX.Element {
  return <p>{settings.theme}</p>;
}

function Middle({ settings }: { readonly settings: Settings }): JSX.Element {
  return (
    <section>
      <Leaf settings={settings} />
    </section>
  );
}

function Top({ settings }: { readonly settings: Settings }): JSX.Element {
  return (
    <div>
      <Middle settings={settings} />
    </div>
  );
}

function Wrapper({ settings }: { readonly settings: Settings }): JSX.Element {
  return <Leaf settings={settings} />;
}

function LibraryBox({
  children,
}: {
  readonly children: ReactNode;
}): JSX.Element {
  return <div>{children}</div>;
}

function Inner(): JSX.Element {
  return (
    <ThemeContext value="light">
      <p>{INNER_TEXT}</p>
    </ThemeContext>
  );
}

function Outer(): JSX.Element {
  return (
    <ThemeContext value="dark">
      <LibraryBox>
        <Inner />
      </LibraryBox>
    </ThemeContext>
  );
}

export { Inner, Leaf, LibraryBox, Middle, Outer, Top, Wrapper };
