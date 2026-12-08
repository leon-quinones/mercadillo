import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const repository = fileURLToPath(new URL('../', import.meta.url));
const git = (...args) => execFileSync('git', args, { cwd: repository, encoding: 'utf8' });
const revision = '0ef2e9de257999c75e91d210d97e243e524bb67a';
const paths = ['src/model.ts', 'src/persistence.ts'];
const estimated = { Entidades: 180, Relaciones: 19, CRUD: 432, Otros: 0 };
const totals = { Entidades: 0, Relaciones: 0, CRUD: 0, Otros: 0 };

const extra = new Set([
  ts.SyntaxKind.Constructor,
  ts.SyntaxKind.MethodDeclaration,
  ts.SyntaxKind.MethodSignature,
  ts.SyntaxKind.PropertyDeclaration,
  ts.SyntaxKind.PropertySignature,
  ts.SyntaxKind.PropertyAssignment,
  ts.SyntaxKind.ShorthandPropertyAssignment,
  ts.SyntaxKind.CaseClause,
  ts.SyntaxKind.DefaultClause,
]);

const crudFunctions = new Set(['keyOf', 'lookupKey', 'findIndex', 'read', 'list', 'transactionCrud']);
const crudMethods = new Set(['create', 'get', 'list', 'update', 'delete']);

function category(node, inherited, file) {
  if (file === paths[0]) {
    const value = ts.isPropertyAssignment(node) && node.initializer;
    if (value && ts.isCallExpression(value) &&
      ts.isIdentifier(value.expression) && value.expression.text === 'ref') return 'Relaciones';
    return inherited;
  }

  if ((ts.isInterfaceDeclaration(node) && node.name.text === 'Crud') ||
    (ts.isFunctionDeclaration(node) && crudFunctions.has(node.name?.text))) return 'CRUD';

  if (ts.isMethodDeclaration(node) && ts.isClassDeclaration(node.parent) &&
    node.parent.name?.text === 'PersistenceService' &&
    ts.isIdentifier(node.name) && crudMethods.has(node.name.text)) return 'CRUD';

  return inherited;
}

function measure(file) {
  const source = ts.createSourceFile(
    file, git('show', `${revision}:${file}`), ts.ScriptTarget.Latest, true, ts.ScriptKind.TS,
  );
  assert.equal(source.parseDiagnostics.length, 0, `Error de sintaxis en ${file}`);
  const counts = { Entidades: 0, Relaciones: 0, CRUD: 0, Otros: 0 };
  const symbols = {};

  function visit(node, inherited, owner) {
    const bucket = category(node, inherited, file);
    const name = node.name?.getText(source);
    const symbol = node.parent === source
      ? name ?? (ts.isVariableStatement(node)
        ? node.declarationList.declarations[0].name.getText(source)
        : 'importaciones')
      : name && node.parent && ts.isClassDeclaration(node.parent)
        ? `${owner}.${name}`
        : owner;
    if (extra.has(node.kind) || (ts.isStatement(node) && !ts.isBlock(node) && !ts.isEmptyStatement(node))) {
      counts[bucket]++;
      const group = symbols[symbol] ??= { Entidades: 0, Relaciones: 0, CRUD: 0, Otros: 0 };
      group[bucket]++;
    }
    ts.forEachChild(node, child => visit(child, bucket, symbol));
  }

  visit(source, file === paths[0] ? 'Entidades' : 'Otros', file);
  return { counts, symbols };
}

// La derivación de Base, Eliminadas y Modificadas aplica a este commit raíz.
assert.equal(git('rev-list', '--parents', '-n', '1', revision).trim(), revision);
const changes = git('diff-tree', '--root', '--no-commit-id', '--name-status', '-r', revision, '--', ...paths)
  .trim().split('\n').map(line => line.split('\t'));
assert.deepEqual(changes, paths.map(file => ['A', file]));

console.log(`Commit ${revision} | TypeScript ${ts.version}`);
for (const path of paths) {
  const { counts, symbols } = measure(path);
  console.log(`\n${path}`);
  console.table(symbols);
  for (const key of Object.keys(totals)) totals[key] += counts[key];
}

const planned = Object.values(estimated).reduce((sum, loc) => sum + loc, 0);
const actual = Object.values(totals).reduce((sum, loc) => sum + loc, 0);
const comparison = Object.fromEntries(Object.entries(totals).map(([key, real]) =>
  [key, { Estimadas: estimated[key], Reales: real, Diferencia: real - estimated[key] }],
));
comparison.Total = { Estimadas: planned, Reales: actual, Diferencia: actual - planned };
console.table(comparison);

// Revisión del alcance: el commit añade los dos fuentes y no identifica
// código incorporado sin cambios desde otro proyecto. El uso de librerías queda fuera.
const reused = 0;
const added = actual - reused;
console.table({
  Base: 0,
  Eliminadas: 0,
  Modificadas: 0,
  Añadidas: added,
  Reutilizadas: reused,
  'Nuevas y modificadas': added,
  'Tamaño total': actual,
});
console.log(`Error sobre estimación: ${((planned - actual) / planned * 100).toFixed(2)} %`);
console.log(`Error sobre tamaño real: ${((planned - actual) / actual * 100).toFixed(2)} %`);
