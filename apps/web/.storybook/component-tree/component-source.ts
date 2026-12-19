import ts from "typescript";

// Reads what one source file says about the React components it declares:
// the components it renders, the props it passes on and the shape of its
// markup, before any name is resolved to another file. It reads source text
// only, so it runs in Node and in tests without a file system.

const COMPONENT_NAME = /^[A-Z]/u;
const STORY_SUFFIX = ".stories.tsx";
const TSX_SUFFIX = ".tsx";
const ID_SEPARATOR = "#";
const CHILDREN_PROP = "children";

// A source file, by its path from the site's folder with `/` separators.
interface SourceText {
  readonly path: string;
  readonly text: string;
}

// A component name as it appears in a tag or expression: `Button`, or
// `Dialog.Close` as root `Dialog` and member `Close`.
interface NameRef {
  readonly root: string;
  readonly member: string | undefined;
  readonly text: string;
}

type ImportBinding =
  | { readonly kind: "named"; readonly module: string; readonly name: string }
  | { readonly kind: "namespace"; readonly module: string };

type ExportTarget =
  | { readonly kind: "local"; readonly name: string }
  | {
      readonly kind: "reexport";
      readonly module: string;
      readonly name: string;
    };

// A prop a component passes on unchanged to a component it renders.
interface Forward {
  readonly prop: string;
  readonly to: NameRef;
  readonly as: string;
}

interface Declaration {
  readonly name: string;
  readonly node: ts.Node;
  readonly fn: ts.SignatureDeclaration;
  readonly isDefault: boolean;
}

// What one component's source says about it, before names are resolved.
interface ComponentSource {
  readonly declaration: Declaration;
  readonly line: number;
  readonly endLine: number;
  readonly tags: NameRef[];
  readonly values: NameRef[];
  readonly forwards: Forward[];
  readonly shingles: Map<string, number>;
  readonly props: number;
  passThrough: NameRef | undefined;
  elements: number;
  depth: number;
}

interface FileModel {
  readonly path: string;
  readonly story: boolean;
  readonly components: Map<string, ComponentSource>;
  readonly imports: Map<string, ImportBinding>;
  readonly exports: Map<string, ExportTarget>;
  // References outside any component, such as a story's `component: Button`.
  readonly fileTags: NameRef[];
  readonly fileValues: NameRef[];
}

function componentId(file: string, name: string): string {
  return `${file}${ID_SEPARATOR}${name}`;
}

// The component's name, from its id.
function nameOf(id: string): string {
  return id.slice(id.lastIndexOf(ID_SEPARATOR) + 1);
}

function isComponentName(name: string): boolean {
  return COMPONENT_NAME.test(name);
}

function hasModifier(node: ts.Node, kind: ts.SyntaxKind): boolean {
  if (!ts.canHaveModifiers(node)) {
    return false;
  }
  return (ts.getModifiers(node) ?? []).some(
    (modifier) => modifier.kind === kind,
  );
}

function containsJsx(node: ts.Node): boolean {
  if (
    ts.isJsxElement(node) ||
    ts.isJsxSelfClosingElement(node) ||
    ts.isJsxFragment(node)
  ) {
    return true;
  }
  return ts.forEachChild(node, containsJsx) === true;
}

// The function a `const Name = …` declares, unwrapping memo() and forwardRef().
function declaredFunction(
  initializer: ts.Expression,
): ts.SignatureDeclaration | undefined {
  if (ts.isArrowFunction(initializer) || ts.isFunctionExpression(initializer)) {
    return initializer;
  }
  if (ts.isCallExpression(initializer)) {
    const [first] = initializer.arguments;
    if (first !== undefined) {
      return declaredFunction(first);
    }
  }
  return undefined;
}

function topLevelDeclarations(sourceFile: ts.SourceFile): Declaration[] {
  const declarations: Declaration[] = [];
  for (const statement of sourceFile.statements) {
    if (
      ts.isFunctionDeclaration(statement) &&
      statement.name !== undefined &&
      isComponentName(statement.name.text) &&
      containsJsx(statement)
    ) {
      declarations.push({
        name: statement.name.text,
        node: statement,
        fn: statement,
        isDefault:
          hasModifier(statement, ts.SyntaxKind.ExportKeyword) &&
          hasModifier(statement, ts.SyntaxKind.DefaultKeyword),
      });
    }
    if (ts.isVariableStatement(statement)) {
      for (const variable of statement.declarationList.declarations) {
        if (
          ts.isIdentifier(variable.name) &&
          isComponentName(variable.name.text) &&
          variable.initializer !== undefined
        ) {
          const fn = declaredFunction(variable.initializer);
          if (fn !== undefined && containsJsx(fn)) {
            declarations.push({
              name: variable.name.text,
              node: variable,
              fn,
              isDefault: false,
            });
          }
        }
      }
    }
  }
  return declarations;
}

function parse(source: SourceText): ts.SourceFile {
  let kind = ts.ScriptKind.TS;
  if (source.path.endsWith(TSX_SUFFIX)) {
    kind = ts.ScriptKind.TSX;
  }
  return ts.createSourceFile(
    source.path,
    source.text,
    ts.ScriptTarget.Latest,
    true,
    kind,
  );
}

function lineOf(sourceFile: ts.SourceFile, position: number): number {
  return sourceFile.getLineAndCharacterOfPosition(position).line + 1;
}

function nameRef(node: ts.Node): NameRef | undefined {
  if (ts.isIdentifier(node)) {
    return { root: node.text, member: undefined, text: node.text };
  }
  if (
    ts.isPropertyAccessExpression(node) &&
    ts.isIdentifier(node.expression) &&
    ts.isIdentifier(node.name)
  ) {
    return {
      root: node.expression.text,
      member: node.name.text,
      text: `${node.expression.text}.${node.name.text}`,
    };
  }
  return undefined;
}

// A tag names a component when it starts with a capital or is a member, such
// as `Dialog.Close`; lowercase identifiers are DOM elements.
function componentTag(tagName: ts.JsxTagNameExpression): NameRef | undefined {
  const ref = nameRef(tagName);
  if (ref === undefined) {
    return undefined;
  }
  if (ref.member === undefined && !isComponentName(ref.root)) {
    return undefined;
  }
  return ref;
}

// Whether an identifier is a value reference rather than a declaration, a
// property name, an import or part of a JSX tag.
function isValueReference(node: ts.Identifier): boolean {
  const { parent } = node;
  if (
    ts.isJsxOpeningElement(parent) ||
    ts.isJsxSelfClosingElement(parent) ||
    ts.isJsxClosingElement(parent) ||
    ts.isJsxAttribute(parent) ||
    ts.isImportSpecifier(parent) ||
    ts.isImportClause(parent) ||
    ts.isNamespaceImport(parent) ||
    ts.isExportSpecifier(parent) ||
    ts.isTypeReferenceNode(parent) ||
    ts.isQualifiedName(parent) ||
    ts.isTypeQueryNode(parent)
  ) {
    return false;
  }
  if (ts.isPropertyAccessExpression(parent)) {
    return parent.expression === node && !isJsxTagPart(parent);
  }
  if (ts.isBindingElement(parent)) {
    return parent.initializer === node;
  }
  if (
    ts.isPropertyAssignment(parent) ||
    ts.isPropertyDeclaration(parent) ||
    ts.isPropertySignature(parent) ||
    ts.isMethodDeclaration(parent)
  ) {
    return parent.name !== node;
  }
  if (
    ts.isVariableDeclaration(parent) ||
    ts.isFunctionDeclaration(parent) ||
    ts.isParameter(parent) ||
    ts.isTypeAliasDeclaration(parent) ||
    ts.isInterfaceDeclaration(parent)
  ) {
    return parent.name !== node;
  }
  return true;
}

function isJsxTagPart(node: ts.Node): boolean {
  const { parent } = node;
  return (
    (ts.isJsxOpeningElement(parent) ||
      ts.isJsxSelfClosingElement(parent) ||
      ts.isJsxClosingElement(parent)) &&
    parent.tagName === node
  );
}

// The props a component's first parameter binds: local name to prop name,
// the name the whole props object goes by, and its rest binding.
interface PropBindings {
  readonly locals: Map<string, string>;
  readonly whole: string | undefined;
  readonly rest: string | undefined;
  readonly count: number;
}

function propBindings(fn: ts.SignatureDeclaration): PropBindings {
  const locals = new Map<string, string>();
  const [parameter] = fn.parameters;
  if (parameter === undefined) {
    return { locals, whole: undefined, rest: undefined, count: 0 };
  }
  let typeMembers = 0;
  if (parameter.type !== undefined && ts.isTypeLiteralNode(parameter.type)) {
    typeMembers = parameter.type.members.length;
  }
  if (ts.isIdentifier(parameter.name)) {
    return {
      locals,
      whole: parameter.name.text,
      rest: undefined,
      count: typeMembers,
    };
  }
  let rest: string | undefined;
  if (ts.isObjectBindingPattern(parameter.name)) {
    for (const element of parameter.name.elements) {
      const { name, propertyName } = element;
      if (ts.isIdentifier(name) && element.dotDotDotToken !== undefined) {
        rest = name.text;
      } else if (ts.isIdentifier(name)) {
        let prop = name.text;
        if (propertyName !== undefined && ts.isIdentifier(propertyName)) {
          prop = propertyName.text;
        }
        locals.set(name.text, prop);
      }
    }
  }
  return {
    locals,
    whole: undefined,
    rest,
    count: Math.max(typeMembers, locals.size),
  };
}

// The prop an expression reads unchanged: `title` or `props.title`.
function forwardedProp(
  expression: ts.Expression | undefined,
  bindings: PropBindings,
): string | undefined {
  if (expression === undefined) {
    return undefined;
  }
  if (ts.isIdentifier(expression)) {
    return bindings.locals.get(expression.text);
  }
  if (
    ts.isPropertyAccessExpression(expression) &&
    ts.isIdentifier(expression.expression) &&
    expression.expression.text === bindings.whole
  ) {
    return expression.name.text;
  }
  return undefined;
}

function returnedExpression(
  fn: ts.SignatureDeclaration,
): ts.Expression | undefined {
  let body: ts.ConciseBody | undefined;
  if (
    ts.isFunctionDeclaration(fn) ||
    ts.isFunctionExpression(fn) ||
    ts.isArrowFunction(fn)
  ) {
    ({ body } = fn);
  }
  if (body === undefined) {
    return undefined;
  }
  if (!ts.isBlock(body)) {
    return body;
  }
  const [statement] = body.statements;
  if (
    body.statements.length === 1 &&
    statement !== undefined &&
    ts.isReturnStatement(statement)
  ) {
    return statement.expression;
  }
  return undefined;
}

function unwrapParentheses(expression: ts.Expression): ts.Expression {
  if (ts.isParenthesizedExpression(expression)) {
    return unwrapParentheses(expression.expression);
  }
  return expression;
}

function forwardsOnly(
  attributes: ts.JsxAttributes,
  bindings: PropBindings,
): boolean {
  return attributes.properties.every((attribute) => {
    if (ts.isJsxSpreadAttribute(attribute)) {
      return (
        ts.isIdentifier(attribute.expression) &&
        (attribute.expression.text === bindings.whole ||
          attribute.expression.text === bindings.rest)
      );
    }
    const { initializer } = attribute;
    return (
      initializer !== undefined &&
      ts.isJsxExpression(initializer) &&
      forwardedProp(initializer.expression, bindings) !== undefined
    );
  });
}

function childrenOnly(
  children: ts.NodeArray<ts.JsxChild>,
  bindings: PropBindings,
): boolean {
  return children.every((child) => {
    if (ts.isJsxText(child)) {
      return child.containsOnlyTriviaWhiteSpaces;
    }
    return (
      ts.isJsxExpression(child) &&
      forwardedProp(child.expression, bindings) === CHILDREN_PROP
    );
  });
}

// The component this one renders and nothing else, passing only its own
// props, if that is all it does.
function passThroughTarget(
  fn: ts.SignatureDeclaration,
  bindings: PropBindings,
): NameRef | undefined {
  const returned = returnedExpression(fn);
  if (returned === undefined) {
    return undefined;
  }
  const expression = unwrapParentheses(returned);
  if (ts.isJsxSelfClosingElement(expression)) {
    const tag = componentTag(expression.tagName);
    if (tag !== undefined && forwardsOnly(expression.attributes, bindings)) {
      return tag;
    }
    return undefined;
  }
  if (ts.isJsxElement(expression)) {
    const opening = expression.openingElement;
    const tag = componentTag(opening.tagName);
    if (
      tag !== undefined &&
      forwardsOnly(opening.attributes, bindings) &&
      childrenOnly(expression.children, bindings)
    ) {
      return tag;
    }
  }
  return undefined;
}

function attributeNames(attributes: ts.JsxAttributes): string {
  const names: string[] = [];
  for (const attribute of attributes.properties) {
    if (ts.isJsxAttribute(attribute)) {
      names.push(attribute.name.getText());
    } else {
      names.push("...");
    }
  }
  return names.sort((a, b) => a.localeCompare(b)).join(",");
}

// An attribute given an expression, as `title={title}`: its name and the
// expression.
function expressionAttribute(
  attribute: ts.JsxAttributeLike,
): { as: string; expression: ts.Expression | undefined } | undefined {
  if (
    ts.isJsxAttribute(attribute) &&
    attribute.initializer !== undefined &&
    ts.isJsxExpression(attribute.initializer)
  ) {
    return {
      as: attribute.name.getText(),
      expression: attribute.initializer.expression,
    };
  }
  return undefined;
}

function addShingle(shingles: Map<string, number>, shingle: string): void {
  shingles.set(shingle, (shingles.get(shingle) ?? 0) + 1);
}

// Walks one file, collecting what each component renders and references.
class FileWalker {
  readonly #model: FileModel;
  #current: ComponentSource | undefined;
  #bindings: PropBindings | undefined;

  constructor(model: FileModel) {
    this.#model = model;
    this.#current = undefined;
    this.#bindings = undefined;
  }

  walkComponent(component: ComponentSource): void {
    this.#current = component;
    this.#bindings = propBindings(component.declaration.fn);
    component.passThrough = passThroughTarget(
      component.declaration.fn,
      this.#bindings,
    );
    this.#visit(component.declaration.fn, 0, "");
    this.#current = undefined;
    this.#bindings = undefined;
  }

  walkOutside(statement: ts.Node): void {
    this.#visit(statement, 0, "");
  }

  #visit(node: ts.Node, depth: number, parentTag: string): void {
    if (ts.isJsxElement(node)) {
      const { attributes, tagName } = node.openingElement;
      const tag = this.#element(tagName, attributes, depth + 1, parentTag);
      this.#visit(attributes, depth + 1, tag);
      for (const child of node.children) {
        this.#visit(child, depth + 1, tag);
      }
      return;
    }
    if (ts.isJsxSelfClosingElement(node)) {
      const tag = this.#element(
        node.tagName,
        node.attributes,
        depth + 1,
        parentTag,
      );
      this.#visit(node.attributes, depth + 1, tag);
      return;
    }
    if (
      ts.isIdentifier(node) &&
      isComponentName(node.text) &&
      isValueReference(node)
    ) {
      this.#value(node);
    }
    ts.forEachChild(node, (child) => {
      this.#visit(child, depth, parentTag);
    });
  }

  // Records one element and returns its tag's text.
  #element(
    tagName: ts.JsxTagNameExpression,
    attributes: ts.JsxAttributes,
    depth: number,
    parentTag: string,
  ): string {
    const text = tagName.getText();
    const tag = componentTag(tagName);
    const current = this.#current;
    if (current === undefined) {
      if (tag !== undefined) {
        this.#model.fileTags.push(tag);
      }
    } else {
      current.elements += 1;
      current.depth = Math.max(current.depth, depth);
      addShingle(current.shingles, `${parentTag}>${text}`);
      addShingle(current.shingles, `${text}(${attributeNames(attributes)})`);
      if (tag !== undefined) {
        current.tags.push(tag);
        this.#forwards(current, tag, attributes);
      }
    }
    return text;
  }

  #forwards(
    component: ComponentSource,
    tag: NameRef,
    attributes: ts.JsxAttributes,
  ): void {
    const bindings = this.#bindings;
    if (bindings === undefined) {
      return;
    }
    const passed = attributes.properties
      .map(expressionAttribute)
      .filter((attribute) => attribute !== undefined);
    for (const { as, expression } of passed) {
      const prop = forwardedProp(expression, bindings);
      if (prop !== undefined && prop !== CHILDREN_PROP) {
        component.forwards.push({ prop, to: tag, as });
      }
    }
  }

  #value(node: ts.Identifier): void {
    const ref = nameRef(node);
    if (ref === undefined) {
      return;
    }
    if (this.#current === undefined) {
      this.#model.fileValues.push(ref);
    } else if (ref.root !== this.#current.declaration.name) {
      this.#current.values.push(ref);
    }
  }
}

function readImport(
  statement: ts.Statement,
  imports: Map<string, ImportBinding>,
): void {
  if (
    !(
      ts.isImportDeclaration(statement) &&
      ts.isStringLiteral(statement.moduleSpecifier)
    ) ||
    statement.importClause === undefined ||
    statement.importClause.phaseModifier === ts.SyntaxKind.TypeKeyword
  ) {
    return;
  }
  const module = statement.moduleSpecifier.text;
  const clause = statement.importClause;
  if (clause.name !== undefined) {
    imports.set(clause.name.text, { kind: "named", module, name: "default" });
  }
  const bindings = clause.namedBindings;
  if (bindings !== undefined && ts.isNamespaceImport(bindings)) {
    imports.set(bindings.name.text, { kind: "namespace", module });
  }
  if (bindings !== undefined && ts.isNamedImports(bindings)) {
    for (const element of bindings.elements) {
      if (!element.isTypeOnly) {
        imports.set(element.name.text, {
          kind: "named",
          module,
          name: (element.propertyName ?? element.name).getText(),
        });
      }
    }
  }
}

function readImports(
  sourceFile: ts.SourceFile,
  imports: Map<string, ImportBinding>,
): void {
  for (const statement of sourceFile.statements) {
    readImport(statement, imports);
  }
}

function readExports(
  sourceFile: ts.SourceFile,
  exports: Map<string, ExportTarget>,
): void {
  for (const statement of sourceFile.statements) {
    if (
      ts.isExportAssignment(statement) &&
      ts.isIdentifier(statement.expression)
    ) {
      exports.set("default", {
        kind: "local",
        name: statement.expression.text,
      });
    }
    if (
      ts.isFunctionDeclaration(statement) &&
      statement.name !== undefined &&
      hasModifier(statement, ts.SyntaxKind.ExportKeyword)
    ) {
      let exported = statement.name.text;
      if (hasModifier(statement, ts.SyntaxKind.DefaultKeyword)) {
        exported = "default";
      }
      exports.set(exported, { kind: "local", name: statement.name.text });
    }
    readNamedExports(statement, exports);
  }
}

// `export { a, b as c }` and `export { a } from "./module"`.
function readNamedExports(
  statement: ts.Statement,
  exports: Map<string, ExportTarget>,
): void {
  if (
    !ts.isExportDeclaration(statement) ||
    statement.isTypeOnly ||
    statement.exportClause === undefined ||
    !ts.isNamedExports(statement.exportClause)
  ) {
    return;
  }
  for (const element of statement.exportClause.elements) {
    const local = (element.propertyName ?? element.name).getText();
    if (
      statement.moduleSpecifier !== undefined &&
      ts.isStringLiteral(statement.moduleSpecifier)
    ) {
      exports.set(element.name.text, {
        kind: "reexport",
        module: statement.moduleSpecifier.text,
        name: local,
      });
    } else {
      exports.set(element.name.text, { kind: "local", name: local });
    }
  }
}

function modelFile(source: SourceText): FileModel {
  const sourceFile = parse(source);
  const model: FileModel = {
    path: source.path,
    story: source.path.endsWith(STORY_SUFFIX),
    components: new Map(),
    imports: new Map(),
    exports: new Map(),
    fileTags: [],
    fileValues: [],
  };
  readImports(sourceFile, model.imports);
  readExports(sourceFile, model.exports);
  const walker = new FileWalker(model);
  const declarations = new Map<ts.Node, ComponentSource>();
  if (!model.story) {
    for (const declaration of topLevelDeclarations(sourceFile)) {
      const component: ComponentSource = {
        declaration,
        line: lineOf(sourceFile, declaration.node.getStart(sourceFile)),
        endLine: lineOf(sourceFile, declaration.node.getEnd()),
        tags: [],
        values: [],
        forwards: [],
        shingles: new Map(),
        props: propBindings(declaration.fn).count,
        passThrough: undefined,
        elements: 0,
        depth: 0,
      };
      model.components.set(declaration.name, component);
      declarations.set(declaration.node, component);
    }
  }
  for (const statement of sourceFile.statements) {
    const declared = declaredStatementComponents(statement, declarations);
    if (declared.length === 0) {
      walker.walkOutside(statement);
    }
    for (const component of declared) {
      walker.walkComponent(component);
    }
  }
  return model;
}

function declaredStatementComponents(
  statement: ts.Statement,
  declarations: Map<ts.Node, ComponentSource>,
): ComponentSource[] {
  const direct = declarations.get(statement);
  if (direct !== undefined) {
    return [direct];
  }
  const found: ComponentSource[] = [];
  if (ts.isVariableStatement(statement)) {
    for (const variable of statement.declarationList.declarations) {
      const component = declarations.get(variable);
      if (component !== undefined) {
        found.push(component);
      }
    }
  }
  return found;
}

// The names of the components a file declares, as `auditComponents` names
// them, so a Storybook transform can register each one by its id.
function declaredComponents(
  source: SourceText,
): { name: string; id: string }[] {
  return topLevelDeclarations(parse(source)).map((declaration) => ({
    name: declaration.name,
    id: componentId(source.path, declaration.name),
  }));
}

export type {
  ComponentSource,
  Declaration,
  FileModel,
  Forward,
  NameRef,
  SourceText,
};
export { componentId, declaredComponents, modelFile, nameOf };
