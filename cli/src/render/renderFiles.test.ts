import { buildSchema } from 'graphql';

import { renderFiles } from './renderFiles';

const schema = buildSchema('type Query { user: User } type User { id: ID! }');

test.each([
  [{ onlyCJSModules: true }, ['guards.cjs.js', 'index.js', 'types.cjs.js']],
  [{ onlyEsModules: true }, ['guards.esm.js', 'index.js', 'types.esm.js']],
  [{}, ['guards.cjs.js', 'guards.esm.js', 'index.esm.js', 'index.js', 'types.cjs.js', 'types.esm.js']],
])('%j renders the files of that module format', (config, modules) => {
  const files = renderFiles(schema, config);
  expect(Object.keys(files).sort()).toEqual([...modules, 'index.d.ts', 'schema.graphql', 'schema.ts'].sort());
  // Files that import each other must agree on the names; `require` leaves out `.js`.
  for (const code of Object.values(files)) {
    for (const [, name] of code.matchAll(/(?:from|require\() ?'\.\/([^']+)'/g)) {
      const file = name.endsWith('.js') ? name : `${name}.js`;
      expect(Object.keys(files)).toContain(file === 'schema.js' ? 'schema.ts' : file);
    }
  }
});
