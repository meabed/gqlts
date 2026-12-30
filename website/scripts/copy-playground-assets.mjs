// Puts what the playground's editor loads into public/playground: Monaco, and the type declarations of the runtime.
import { cpSync, readdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';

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

const typesOf = (folder, path, depth = Infinity) =>
  readdirSync(folder, { recursive: true, encoding: 'utf8' })
    .map((file) => file.replaceAll('\\', '/'))
    .filter((file) => file.endsWith('.d.ts') && file.split('/').length <= depth)
    .map((file) => [`${path}/${file}`, readFileSync(join(folder, file), 'utf8')]);

// The packages whose types a generated client shows: the observable of a subscription, and the request options.
const folderOf = (name, from) =>
  dirname(realpathSync(createRequire(join(from, 'index.js')).resolve(`${name}/package.json`)));
const observable = folderOf('zen-observable-ts', join(root, '../runtime'));
const packages = {
  'zen-observable-ts': observable,
  '@types/zen-observable': folderOf('@types/zen-observable', observable),
  axios: folderOf('axios', join(root, '../runtime')),
};
const types = [
  ...typesOf(runtime, 'runtime'),
  ...Object.entries(packages).flatMap(([name, folder]) => typesOf(folder, `node_modules/${name}`, 1)),
];
writeFileSync(join(target, 'types.json'), JSON.stringify(Object.fromEntries(types)));
