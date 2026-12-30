// Puts what the playground's editor loads into public/playground: Monaco, and the type declarations of the runtime.
import { cpSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const root = join(import.meta.dirname, '..');
const target = join(root, 'public/playground');
const runtime = join(root, '../runtime/dist');

rmSync(target, { recursive: true, force: true });
cpSync(join(root, 'node_modules/monaco-editor/min/vs'), join(target, 'vs'), {
  recursive: true,
  dereference: true,
  // Translations of the editor's own menus; the site is in English.
  filter: (path) => !path.replaceAll('\\', '/').endsWith('/nls/lang'),
});

const types = readdirSync(runtime, { recursive: true, encoding: 'utf8' })
  .filter((path) => path.endsWith('.d.ts'))
  .map((path) => [path.replaceAll('\\', '/'), readFileSync(join(runtime, path), 'utf8')]);
writeFileSync(join(target, 'runtime-types.json'), JSON.stringify(Object.fromEntries(types)));
